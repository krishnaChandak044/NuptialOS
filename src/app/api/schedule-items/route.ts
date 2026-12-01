import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { scheduleItems } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditEvents } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const createScheduleSchema = z.object({
  eventId: z.string().min(1),
  title: z.string().trim().min(1).max(160),
  startAt: z.string().min(1),
  endAt: z.string().optional().nullable(),
  location: z.string().trim().max(150).optional().nullable(),
  ownerUserId: z.string().optional().nullable(),
  setupRequirements: z.string().trim().max(400).optional().nullable(),
  contingencyNotes: z.string().trim().max(400).optional().nullable(),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditEvents(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createScheduleSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid schedule item." },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();
  const data = parsed.data;
  await db.insert(scheduleItems).values({
    id,
    workspaceId: session.workspace.id,
    eventId: data.eventId,
    title: data.title,
    startAt: new Date(data.startAt).toISOString(),
    endAt: data.endAt ? new Date(data.endAt).toISOString() : null,
    location: data.location || null,
    ownerUserId: data.ownerUserId || session.user.id,
    setupRequirements: data.setupRequirements || null,
    contingencyNotes: data.contingencyNotes || null,
    status: "pending",
    updatedByUserId: session.user.id,
  });

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "schedule_item",
    entityId: id,
    action: "create",
    summary: `Added run-sheet item "${data.title}"`,
    reversible: false,
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}
