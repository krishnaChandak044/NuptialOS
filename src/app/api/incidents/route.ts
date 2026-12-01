import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { incidents } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditIncidents } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const createIncidentSchema = z.object({
  title: z.string().trim().min(1).max(180),
  severity: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  eventId: z.string().optional().nullable(),
  guestId: z.string().optional().nullable(),
  ownerUserId: z.string().optional().nullable(),
  description: z.string().trim().max(500).optional().nullable(),
  nextUpdateAt: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditIncidents(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createIncidentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid issue details." }, { status: 400 });
  }

  const id = crypto.randomUUID();
  const data = parsed.data;
  await db.insert(incidents).values({
    id,
    workspaceId: session.workspace.id,
    title: data.title,
    severity: data.severity,
    status: "open",
    eventId: data.eventId || null,
    guestId: data.guestId || null,
    ownerUserId: data.ownerUserId || session.user.id,
    description: data.description || null,
    nextUpdateAt: data.nextUpdateAt || null,
    updatedByUserId: session.user.id,
  });

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "incident",
    entityId: id,
    action: "create",
    summary: `Logged ${data.severity} issue: ${data.title}`,
    reversible: false,
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}
