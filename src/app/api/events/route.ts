import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { events } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditEvents } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const createEventSchema = z.object({
  name: z.string().trim().min(1).max(120),
  startAt: z.string().min(1),
  endAt: z.string().optional().nullable(),
  timezone: z.string().trim().min(1).default("UTC"),
  venueName: z.string().trim().max(150).optional().nullable(),
  address: z.string().trim().max(300).optional().nullable(),
  status: z.enum(["draft", "confirmed", "completed", "cancelled"]).default("confirmed"),
  audienceNotes: z.string().trim().max(300).optional().nullable(),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditEvents(session.membership.role)) {
    return NextResponse.json(
      { error: "Your role does not permit creating events." },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = createEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid event input." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const startDate = new Date(data.startAt);
  if (Number.isNaN(startDate.getTime())) {
    return NextResponse.json({ error: "Invalid start time." }, { status: 400 });
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await db.insert(events).values({
    id,
    workspaceId: session.workspace.id,
    name: data.name,
    startAt: startDate.toISOString(),
    endAt: data.endAt ? new Date(data.endAt).toISOString() : null,
    timezone: data.timezone || session.workspace.timezone,
    venueName: data.venueName || null,
    address: data.address || null,
    status: data.status,
    audienceNotes: data.audienceNotes || null,
    updatedByUserId: session.user.id,
    createdAt: now,
    updatedAt: now,
  });

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "event",
    entityId: id,
    action: "create",
    summary: `Added event ${data.name}`,
    after: { id, name: data.name, startAt: startDate.toISOString() },
    reversible: true,
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}
