import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  accommodationRequests,
  guests,
  roomAllocations,
  roomAssignmentGuests,
  roomAssignments,
  roomTypes,
} from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditRooms } from "@/lib/permissions";
import { validateRoomAssignment } from "@/lib/room-validation";
import { recordAuditEvent } from "@/lib/audit";
import { checkIdempotency, saveIdempotency } from "@/lib/idempotency";

const createAssignmentSchema = z.object({
  allocationId: z.string().min(1),
  requestId: z.string().optional().nullable(),
  guestIds: z.array(z.string().min(1)).min(1, "Select at least one guest."),
  label: z.string().trim().min(1).max(120),
  checkInDate: z.string(),
  checkOutDate: z.string(),
  partySize: z.number().int().min(1).max(12),
  assignmentStatus: z.enum(["draft", "assigned"]).default("assigned"),
  overrideReason: z.string().trim().max(300).optional().nullable(),
  notes: z.string().trim().max(400).optional().nullable(),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditRooms(session.membership.role)) {
    return NextResponse.json(
      { error: "Your role does not permit assigning rooms." },
      { status: 403 }
    );
  }

  const idempKey = req.headers.get("idempotency-key");
  const replay = await checkIdempotency(
    idempKey,
    session.workspace.id,
    session.user.id,
    "POST:/api/room-assignments"
  );
  if (replay) return replay;

  const body = await req.json();
  const parsed = createAssignmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid assignment input." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const wsId = session.workspace.id;

  const [alloc] = await db
    .select()
    .from(roomAllocations)
    .where(
      and(
        eq(roomAllocations.id, data.allocationId),
        eq(roomAllocations.workspaceId, wsId)
      )
    )
    .limit(1);

  if (!alloc) {
    return NextResponse.json(
      { error: "Room allocation block not found." },
      { status: 404 }
    );
  }

  const [roomType] = await db
    .select()
    .from(roomTypes)
    .where(eq(roomTypes.id, alloc.roomTypeId))
    .limit(1);

  if (!roomType) {
    return NextResponse.json(
      { error: "Room type not found." },
      { status: 404 }
    );
  }

  const requestRow = data.requestId
    ? (
        await db
          .select()
          .from(accommodationRequests)
          .where(
            and(
              eq(accommodationRequests.id, data.requestId),
              eq(accommodationRequests.workspaceId, wsId)
            )
          )
          .limit(1)
      )[0] ?? null
    : null;

  const [existingAllocAssignments, guestOverlapRows] = await Promise.all([
    db
      .select()
      .from(roomAssignments)
      .where(
        and(
          eq(roomAssignments.allocationId, alloc.id),
          eq(roomAssignments.workspaceId, wsId)
        )
      ),
    db
      .select({
        assignmentId: roomAssignments.id,
        guestId: guests.id,
        guestName: guests.displayName,
        checkInDate: roomAssignments.checkInDate,
        checkOutDate: roomAssignments.checkOutDate,
        label: roomAssignments.label,
        assignmentStatus: roomAssignments.assignmentStatus,
      })
      .from(roomAssignmentGuests)
      .innerJoin(
        roomAssignments,
        eq(roomAssignmentGuests.assignmentId, roomAssignments.id)
      )
      .innerJoin(guests, eq(roomAssignmentGuests.guestId, guests.id))
      .where(
        and(
          eq(roomAssignmentGuests.workspaceId, wsId),
          inArray(roomAssignmentGuests.guestId, data.guestIds)
        )
      ),
  ]);

  const activeOverlaps = guestOverlapRows.filter(
    (r) => r.assignmentStatus === "draft" || r.assignmentStatus === "assigned"
  );

  const validation = validateRoomAssignment({
    checkInDate: data.checkInDate,
    checkOutDate: data.checkOutDate,
    partySize: data.partySize,
    guestIds: data.guestIds,
    overrideReason: data.overrideReason,
    allocation: alloc,
    roomType,
    request: requestRow,
    existingAllocationAssignments: existingAllocAssignments,
    overlappingGuestAssignments: activeOverlaps,
  });

  if (!validation.valid) {
    return NextResponse.json(
      {
        error:
          validation.hardErrors[0]?.message ||
          "Please resolve policy warnings or provide an override reason.",
        code: "VALIDATION_FAILED",
        validation,
      },
      { status: 422 }
    );
  }

  const assignmentId = crypto.randomUUID();
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    await tx.insert(roomAssignments).values({
      id: assignmentId,
      workspaceId: wsId,
      allocationId: alloc.id,
      requestId: requestRow?.id || null,
      label: data.label,
      checkInDate: data.checkInDate,
      checkOutDate: data.checkOutDate,
      partySize: data.partySize,
      assignmentStatus: data.assignmentStatus,
      hotelBookingStatus: "not_submitted",
      stayProgress: "expected",
      overrideReason: validation.requiresOverride
        ? data.overrideReason || null
        : null,
      needsReconfirmation: false,
      notes: data.notes || null,
      assignedByUserId: session.user.id,
      updatedByUserId: session.user.id,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(roomAssignmentGuests).values(
      data.guestIds.map((guestId) => ({
        id: crypto.randomUUID(),
        workspaceId: wsId,
        assignmentId,
        guestId,
        createdAt: now,
      }))
    );

    if (requestRow) {
      await tx
        .update(accommodationRequests)
        .set({
          status: "fulfilled",
          version: requestRow.version + 1,
          updatedByUserId: session.user.id,
          updatedAt: now,
        })
        .where(eq(accommodationRequests.id, requestRow.id));
    }
  });

  await recordAuditEvent({
    workspaceId: wsId,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "room_assignment",
    entityId: assignmentId,
    action: "assign",
    summary: `Assigned "${data.label}" (${data.checkInDate} to ${data.checkOutDate}); hotel confirmation pending`,
    after: {
      assignmentId,
      allocationId: alloc.id,
      checkInDate: data.checkInDate,
      checkOutDate: data.checkOutDate,
      hotelBookingStatus: "not_submitted",
    },
    reversible: false,
  });

  const payload = { id: assignmentId, ok: true, validation };
  await saveIdempotency(
    idempKey,
    wsId,
    session.user.id,
    "POST:/api/room-assignments",
    201,
    payload
  );

  return NextResponse.json(payload, { status: 201 });
}
