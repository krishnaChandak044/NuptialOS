import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { communicationActivities } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditComms } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const updateCommSchema = z.object({
  version: z.number().int().positive(),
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
    .optional(),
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
    .optional(),
  nextAction: z.string().trim().max(200).nullable().optional(),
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
  if (!canEditComms(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateCommSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(communicationActivities)
    .where(
      and(
        eq(communicationActivities.id, id),
        eq(communicationActivities.workspaceId, session.workspace.id)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Record not found." }, { status: 404 });
  }

  if (existing.version !== parsed.data.version) {
    return NextResponse.json(
      { error: "Record updated elsewhere. Refresh and retry." },
      { status: 409 }
    );
  }

  const nextStatus = parsed.data.status ?? existing.status;
  const nextOutcome = parsed.data.outcome ?? existing.outcome;

  await db
    .update(communicationActivities)
    .set({
      status: nextStatus,
      outcome: nextOutcome,
      nextAction:
        parsed.data.nextAction !== undefined
          ? parsed.data.nextAction
          : existing.nextAction,
      notes:
        parsed.data.notes !== undefined ? parsed.data.notes : existing.notes,
      version: existing.version + 1,
      updatedByUserId: session.user.id,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(communicationActivities.id, existing.id));

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "communication",
    entityId: existing.id,
    action: "update",
    summary: `Logged ${existing.channel} outcome (${nextOutcome}) for "${existing.purpose}"`,
    reversible: false,
  });

  return NextResponse.json({ ok: true, version: existing.version + 1 });
}
