import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  accommodationRequests,
  guests,
  roomAssignmentGuests,
  rsvps,
  tasks,
} from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditGuests } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const mergeSchema = z.object({
  primaryGuestId: z.string().min(1),
  duplicateGuestId: z.string().min(1),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditGuests(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = mergeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid merge request." }, { status: 400 });
  }

  const { primaryGuestId, duplicateGuestId } = parsed.data;
  if (primaryGuestId === duplicateGuestId) {
    return NextResponse.json(
      { error: "Cannot merge a guest into themselves." },
      { status: 400 }
    );
  }

  const wsId = session.workspace.id;

  const [[primary], [dup]] = await Promise.all([
    db
      .select()
      .from(guests)
      .where(
        and(
          eq(guests.id, primaryGuestId),
          eq(guests.workspaceId, wsId),
          isNull(guests.archivedAt)
        )
      )
      .limit(1),
    db
      .select()
      .from(guests)
      .where(
        and(
          eq(guests.id, duplicateGuestId),
          eq(guests.workspaceId, wsId),
          isNull(guests.archivedAt)
        )
      )
      .limit(1),
  ]);

  if (!primary || !dup) {
    return NextResponse.json(
      { error: "One or both guest records were not found." },
      { status: 404 }
    );
  }

  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    // Fill missing non-empty attributes onto primary
    await tx
      .update(guests)
      .set({
        phone: primary.phone || dup.phone,
        email: primary.email || dup.email,
        arrivalDate: primary.arrivalDate || dup.arrivalDate,
        departureDate: primary.departureDate || dup.departureDate,
        accommodationNeeded:
          primary.accommodationNeeded || dup.accommodationNeeded,
        accessibilityNeedFlag:
          primary.accessibilityNeedFlag || dup.accessibilityNeedFlag,
        dietaryNeedFlag: primary.dietaryNeedFlag || dup.dietaryNeedFlag,
        publicNotes:
          [primary.publicNotes, dup.publicNotes].filter(Boolean).join(" · ") ||
          null,
        version: primary.version + 1,
        updatedByUserId: session.user.id,
        updatedAt: now,
      })
      .where(eq(guests.id, primary.id));

    // Re-link RSVPs where primary has no entry for that event
    const [primaryRsvps, dupRsvps] = await Promise.all([
      tx.select().from(rsvps).where(eq(rsvps.guestId, primary.id)),
      tx.select().from(rsvps).where(eq(rsvps.guestId, dup.id)),
    ]);
    const primaryEvents = new Set(primaryRsvps.map((r) => r.eventId));
    for (const dr of dupRsvps) {
      if (!primaryEvents.has(dr.eventId)) {
        await tx
          .update(rsvps)
          .set({ guestId: primary.id, updatedAt: now })
          .where(eq(rsvps.id, dr.id));
      } else {
        await tx.delete(rsvps).where(eq(rsvps.id, dr.id));
      }
    }

    // Re-link accommodation requests, tasks, and room assignment links
    await tx
      .update(accommodationRequests)
      .set({ guestId: primary.id, updatedAt: now })
      .where(eq(accommodationRequests.guestId, dup.id));

    await tx
      .update(tasks)
      .set({ guestId: primary.id, updatedAt: now })
      .where(eq(tasks.guestId, dup.id));

    const [primaryAssignments, dupAssignments] = await Promise.all([
      tx
        .select()
        .from(roomAssignmentGuests)
        .where(eq(roomAssignmentGuests.guestId, primary.id)),
      tx
        .select()
        .from(roomAssignmentGuests)
        .where(eq(roomAssignmentGuests.guestId, dup.id)),
    ]);
    const primaryAsgIds = new Set(primaryAssignments.map((a) => a.assignmentId));
    for (const da of dupAssignments) {
      if (!primaryAsgIds.has(da.assignmentId)) {
        await tx
          .update(roomAssignmentGuests)
          .set({ guestId: primary.id })
          .where(eq(roomAssignmentGuests.id, da.id));
      } else {
        await tx
          .delete(roomAssignmentGuests)
          .where(eq(roomAssignmentGuests.id, da.id));
      }
    }

    // Soft-archive duplicate preserving merge link
    await tx
      .update(guests)
      .set({
        mergedIntoGuestId: primary.id,
        archivedAt: now,
        version: dup.version + 1,
        updatedByUserId: session.user.id,
        updatedAt: now,
      })
      .where(eq(guests.id, dup.id));
  });

  await recordAuditEvent({
    workspaceId: wsId,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "guest",
    entityId: primary.id,
    action: "merge",
    summary: `Merged duplicate record (${dup.displayName}) into ${primary.displayName}`,
    before: { duplicateGuestId: dup.id, primaryGuestId: primary.id },
    after: { mergedIntoGuestId: primary.id },
    reversible: false,
  });

  return NextResponse.json({ ok: true, primaryGuestId: primary.id });
}
