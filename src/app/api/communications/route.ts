import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { communicationActivities } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditComms } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";
import { isValidIsoDate } from "@/lib/dates";

const createCommSchema = z.object({
  guestId: z.string().optional().nullable(),
  eventId: z.string().optional().nullable(),
  channel: z.enum(["whatsapp", "phone", "sms", "email"]).default("whatsapp"),
  purpose: z.string().trim().min(1).max(200),
  templateName: z.string().trim().max(100).optional().nullable(),
  messageDraft: z.string().trim().max(2000).optional().nullable(),
  status: z
    .enum([
      "draft",
      "ready",
      "sent_or_called",
      "delivery_failed",
      "response_received",
      "follow_up_due",
      "closed",
    ])
    .default("ready"),
  outcome: z
    .enum([
      "pending",
      "reached",
      "voicemail",
      "no_answer",
      "wrong_number",
      "declined",
      "sent",
      "other",
    ])
    .default("pending"),
  ownerUserId: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  nextAction: z.string().trim().max(200).optional().nullable(),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditComms(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createCommSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid communication entry." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (data.dueDate && !isValidIsoDate(data.dueDate)) {
    return NextResponse.json(
      { error: "Due date must be YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await db.insert(communicationActivities).values({
    id,
    workspaceId: session.workspace.id,
    guestId: data.guestId || null,
    eventId: data.eventId || null,
    channel: data.channel,
    purpose: data.purpose,
    templateName: data.templateName || null,
    messageDraft: data.messageDraft || null,
    status: data.status,
    outcome: data.outcome,
    ownerUserId: data.ownerUserId || session.user.id,
    dueDate: data.dueDate || null,
    nextAction: data.nextAction || null,
    updatedByUserId: session.user.id,
    createdAt: now,
    updatedAt: now,
  });

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "communication",
    entityId: id,
    action: "create",
    summary: `Queued ${data.channel} follow-up: ${data.purpose}`,
    reversible: false,
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}
