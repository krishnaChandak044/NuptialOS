import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { events, guests, rsvps } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditGuests } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const upsertRsvpSchema = z.object({
  guestId: z.string().min(1),
  eventId: z.string().min(1),
  responseState: z.enum(["pending", "attending", "declined", "tentative"]),
  partyCount: z.number().int().min(1).max(20).default(1),
});

export async function PUT(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditGuests(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = upsertRsvpSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid RSVP payload." }, { status: 400 });
  }

  const { guestId, eventId, responseState, partyCount } = parsed.data;
  const wsId = session.workspace.id;

  const [[guest], [event]] = await Promise.all([
    db
      .select({ id: guests.id, displayName: guests.displayName })
      .from(guests)
      .where(and(eq(guests.id, guestId), eq(guests.workspaceId, wsId)))
      .limit(1),
    db
      .select({ id: events.id, name: events.name })
      .from(events)
      .where(and(eq(events.id, eventId), eq(events.workspaceId, wsId)))
      .limit(1),
  ]);

  if (!guest || !event) {
    return NextResponse.json(
      { error: "Guest or event not found in this workspace." },
      { status: 404 }
    );
  }

  const [existing] = await db
    .select()
    .from(rsvps)
    .where(and(eq(rsvps.guestId, guestId), eq(rsvps.eventId, eventId)))
    .limit(1);

  const now = new Date().toISOString();
  if (existing) {
    await db
      .update(rsvps)
      .set({
        responseState,
        partyCount,
        version: existing.version + 1,
        updatedByUserId: session.user.id,
        updatedAt: now,
      })
      .where(eq(rsvps.id, existing.id));
  } else {
    await db.insert(rsvps).values({
      id: crypto.randomUUID(),
      workspaceId: wsId,
      guestId,
      eventId,
      responseState,
      partyCount,
      responseSource: "coordinator",
      updatedByUserId: session.user.id,
      createdAt: now,
      updatedAt: now,
    });
  }

  await recordAuditEvent({
    workspaceId: wsId,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "rsvp",
    entityId: existing?.id || `${guestId}:${eventId}`,
    action: "update",
    summary: `Set ${guest.displayName} RSVP for ${event.name} to ${responseState}`,
    before: existing ? { responseState: existing.responseState } : null,
    after: { responseState },
    reversible: false,
  });

  return NextResponse.json({ ok: true });
}
