import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import {
  auditEvents,
  events,
  guests,
  roomAssignments,
  tasks,
} from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canUndoAudit } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canUndoAudit(session.membership.role)) {
    return NextResponse.json(
      { error: "Your role does not permit undoing history changes." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const wsId = session.workspace.id;

  const [event] = await db
    .select()
    .from(auditEvents)
    .where(and(eq(auditEvents.id, id), eq(auditEvents.workspaceId, wsId)))
    .limit(1);

  if (!event) {
    return NextResponse.json(
      { error: "Audit record not found." },
      { status: 404 }
    );
  }
  if (!event.reversible || event.undoneAt) {
    return NextResponse.json(
      { error: "This change cannot be undone or was already undone." },
      { status: 400 }
    );
  }

  const before = event.beforeSnapshot
    ? (JSON.parse(event.beforeSnapshot) as Record<string, unknown>)
    : null;
  const now = new Date().toISOString();

  if (event.entityType === "guest") {
    if (event.action === "create") {
      await db
        .update(guests)
        .set({ archivedAt: now, updatedByUserId: session.user.id, updatedAt: now })
        .where(and(eq(guests.id, event.entityId), eq(guests.workspaceId, wsId)));
    } else if (before) {
      const patch: Record<string, unknown> = {
        updatedByUserId: session.user.id,
        updatedAt: now,
      };
      for (const k of [
        "displayName",
        "preferredName",
        "groupId",
        "preferredChannel",
        "side",
        "arrivalDate",
        "departureDate",
        "accommodationNeeded",
        "accessibilityNeedFlag",
        "dietaryNeedFlag",
        "publicNotes",
        "archivedAt",
      ]) {
        if (k in before) patch[k] = before[k];
      }
      await db
        .update(guests)
        .set(patch)
        .where(and(eq(guests.id, event.entityId), eq(guests.workspaceId, wsId)));
    }
  } else if (event.entityType === "task") {
    if (event.action === "create") {
      await db
        .update(tasks)
        .set({ archivedAt: now, updatedByUserId: session.user.id, updatedAt: now })
        .where(and(eq(tasks.id, event.entityId), eq(tasks.workspaceId, wsId)));
    } else if (before) {
      const patch: Record<string, unknown> = {
        updatedByUserId: session.user.id,
        updatedAt: now,
      };
      for (const k of ["title", "status", "ownerUserId", "dueDate", "priority"]) {
        if (k in before) patch[k] = before[k];
      }
      await db
        .update(tasks)
        .set(patch)
        .where(and(eq(tasks.id, event.entityId), eq(tasks.workspaceId, wsId)));
    }
  } else if (event.entityType === "event") {
    if (event.action === "create") {
      await db
        .update(events)
        .set({ archivedAt: now, updatedByUserId: session.user.id, updatedAt: now })
        .where(and(eq(events.id, event.entityId), eq(events.workspaceId, wsId)));
    } else if (before) {
      const patch: Record<string, unknown> = {
        updatedByUserId: session.user.id,
        updatedAt: now,
      };
      for (const k of ["name", "startAt", "venueName", "status"]) {
        if (k in before) patch[k] = before[k];
      }
      await db
        .update(events)
        .set(patch)
        .where(and(eq(events.id, event.entityId), eq(events.workspaceId, wsId)));
    }
  } else if (event.entityType === "room_assignment" && before) {
    const patch: Record<string, unknown> = {
      updatedByUserId: session.user.id,
      updatedAt: now,
    };
    for (const k of [
      "checkInDate",
      "checkOutDate",
      "partySize",
      "assignmentStatus",
      "hotelBookingStatus",
      "stayProgress",
      "confirmationReference",
    ]) {
      if (k in before) patch[k] = before[k];
    }
    await db
      .update(roomAssignments)
      .set(patch)
      .where(
        and(
          eq(roomAssignments.id, event.entityId),
          eq(roomAssignments.workspaceId, wsId)
        )
      );
  } else {
    return NextResponse.json(
      { error: "Undo is not supported for this entity type." },
      { status: 400 }
    );
  }

  await db
    .update(auditEvents)
    .set({ undoneAt: now })
    .where(eq(auditEvents.id, event.id));

  await recordAuditEvent({
    workspaceId: wsId,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: event.entityType,
    entityId: event.entityId,
    action: "undo",
    summary: `Undid: ${event.summary}`,
    reversible: false,
  });

  return NextResponse.json({ ok: true });
}
