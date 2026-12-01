import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { accommodationRequests, roomAssignments, users } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditRooms } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";
import { isValidIsoDate } from "@/lib/dates";

const updateAssignmentSchema = z.object({
  version: z.number().int().positive(),
  forceOverwrite: z.boolean().optional(),
  checkInDate: z.string().optional(),
  checkOutDate: z.string().optional(),
  partySize: z.number().int().min(1).max(12).optional(),
  assignmentStatus: z
    .enum(["draft", "assigned", "released", "cancelled"])
    .optional(),
  hotelBookingStatus: z
    .enum([
      "not_submitted",
      "submitted",
      "hotel_confirmed",
      "hotel_declined",
      "changed",
      "unknown",
    ])
    .optional(),
  stayProgress: z
    .enum(["expected", "checked_in", "checked_out", "no_show"])
    .optional(),
  confirmationReference: z.string().trim().max(100).nullable().optional(),
  confirmationSource: z.string().trim().max(200).nullable().optional(),
  notes: z.string().trim().max(400).nullable().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditRooms(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid assignment update." },
      { status: 400 }
    );
  }

  const wsId = session.workspace.id;
  const [existing] = await db
    .select()
    .from(roomAssignments)
    .where(and(eq(roomAssignments.id, id), eq(roomAssignments.workspaceId, wsId)))
    .limit(1);

  if (!existing) {
    return NextResponse.json(
      { error: "Room assignment not found." },
      { status: 404 }
    );
  }

  const data = parsed.data;
  if (existing.version !== data.version && !data.forceOverwrite) {
    const [updater] = existing.updatedByUserId
      ? await db
          .select({ name: users.name })
          .from(users)
          .where(eq(users.id, existing.updatedByUserId))
          .limit(1)
      : [];
    return NextResponse.json(
      {
        error: `Assignment was modified by ${updater?.name || "another coordinator"}.`,
        code: "VERSION_CONFLICT",
        serverRecord: existing,
      },
      { status: 409 }
    );
  }

  const nextCheckIn = data.checkInDate ?? existing.checkInDate;
  const nextCheckOut = data.checkOutDate ?? existing.checkOutDate;
  if (
    !isValidIsoDate(nextCheckIn) ||
    !isValidIsoDate(nextCheckOut) ||
    nextCheckOut <= nextCheckIn
  ) {
    return NextResponse.json(
      { error: "Check-out date must be after check-in date." },
      { status: 400 }
    );
  }

  const datesOrPartyChanged =
    nextCheckIn !== existing.checkInDate ||
    nextCheckOut !== existing.checkOutDate ||
    (data.partySize !== undefined && data.partySize !== existing.partySize);

  const wasSubmittedOrConfirmed =
    existing.hotelBookingStatus === "submitted" ||
    existing.hotelBookingStatus === "hotel_confirmed";

  // Docs 06: Changing dates or occupants after hotel request sent triggers re-confirmation!
  let nextHotelStatus = data.hotelBookingStatus ?? existing.hotelBookingStatus;
  let nextNeedsReconfirmation = existing.needsReconfirmation;

  if (datesOrPartyChanged && wasSubmittedOrConfirmed && !data.hotelBookingStatus) {
    nextHotelStatus = "changed";
    nextNeedsReconfirmation = true;
  } else if (data.hotelBookingStatus === "hotel_confirmed") {
    if (!data.confirmationReference && !existing.confirmationReference) {
      return NextResponse.json(
        {
          error:
            "A confirmation reference number from the hotel is required before marking a room hotel-confirmed.",
        },
        { status: 400 }
      );
    }
    nextNeedsReconfirmation = false;
  }

  const now = new Date().toISOString();
  const nextAssignmentStatus =
    data.assignmentStatus ?? existing.assignmentStatus;

  await db.transaction(async (tx) => {
    await tx
      .update(roomAssignments)
      .set({
        checkInDate: nextCheckIn,
        checkOutDate: nextCheckOut,
        partySize: data.partySize ?? existing.partySize,
        assignmentStatus: nextAssignmentStatus,
        hotelBookingStatus: nextHotelStatus,
        stayProgress: data.stayProgress ?? existing.stayProgress,
        confirmationReference:
          data.confirmationReference !== undefined
            ? data.confirmationReference
            : existing.confirmationReference,
        confirmationSource:
          data.confirmationSource !== undefined
            ? data.confirmationSource
            : existing.confirmationSource,
        confirmedAt:
          nextHotelStatus === "hotel_confirmed" && !existing.confirmedAt
            ? now
            : existing.confirmedAt,
        needsReconfirmation: nextNeedsReconfirmation,
        notes: data.notes !== undefined ? data.notes : existing.notes,
        version: existing.version + 1,
        updatedByUserId: session.user.id,
        updatedAt: now,
      })
      .where(eq(roomAssignments.id, existing.id));

    // Reopen linked accommodation request if released
    if (
      (nextAssignmentStatus === "released" ||
        nextAssignmentStatus === "cancelled") &&
      existing.requestId
    ) {
      await tx
        .update(accommodationRequests)
        .set({
          status: "needs_review",
          updatedByUserId: session.user.id,
          updatedAt: now,
        })
        .where(eq(accommodationRequests.id, existing.requestId));
    }
  });

  await recordAuditEvent({
    workspaceId: wsId,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "room_assignment",
    entityId: existing.id,
    action: nextAssignmentStatus === "released" ? "release" : "update",
    summary: `Updated "${existing.label}" · Assignment: ${nextAssignmentStatus}, Hotel: ${nextHotelStatus}, Stay: ${data.stayProgress ?? existing.stayProgress}`,
    before: {
      checkInDate: existing.checkInDate,
      checkOutDate: existing.checkOutDate,
      partySize: existing.partySize,
      assignmentStatus: existing.assignmentStatus,
      hotelBookingStatus: existing.hotelBookingStatus,
      stayProgress: existing.stayProgress,
      confirmationReference: existing.confirmationReference,
    },
    after: {
      checkInDate: nextCheckIn,
      checkOutDate: nextCheckOut,
      partySize: data.partySize ?? existing.partySize,
      assignmentStatus: nextAssignmentStatus,
      hotelBookingStatus: nextHotelStatus,
      stayProgress: data.stayProgress ?? existing.stayProgress,
      confirmationReference:
        data.confirmationReference ?? existing.confirmationReference,
    },
    reversible: nextAssignmentStatus !== "released",
  });

  return NextResponse.json({ ok: true, version: existing.version + 1 });
}
