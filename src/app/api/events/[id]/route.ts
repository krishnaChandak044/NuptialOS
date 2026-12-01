import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { events } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditEvents } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const updateEventSchema = z.object({
  version: z.number().int().positive(),
  name: z.string().trim().min(1).max(120).optional(),
  startAt: z.string().optional(),
  endAt: z.string().nullable().optional(),
  timezone: z.string().trim().min(1).optional(),
  venueName: z.string().trim().max(150).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  status: z.enum(["draft", "confirmed", "completed", "cancelled"]).optional(),
  audienceNotes: z.string().trim().max(300).nullable().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditEvents(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateEventSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid event update." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(events)
    .where(
      and(
        eq(events.id, id),
        eq(events.workspaceId, session.workspace.id),
        isNull(events.archivedAt)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  if (existing.version !== parsed.data.version) {
    return NextResponse.json(
      {
        error: "Event changed on server while editing.",
        code: "VERSION_CONFLICT",
        serverRecord: existing,
      },
      { status: 409 }
    );
  }

  const data = parsed.data;
  const nextValues = {
    name: data.name ?? existing.name,
    startAt: data.startAt
      ? new Date(data.startAt).toISOString()
      : existing.startAt,
    endAt:
      data.endAt !== undefined
        ? data.endAt
          ? new Date(data.endAt).toISOString()
          : null
        : existing.endAt,
    timezone: data.timezone ?? existing.timezone,
    venueName: data.venueName !== undefined ? data.venueName : existing.venueName,
    address: data.address !== undefined ? data.address : existing.address,
    status: data.status ?? existing.status,
    audienceNotes:
      data.audienceNotes !== undefined
        ? data.audienceNotes
        : existing.audienceNotes,
    version: existing.version + 1,
    updatedByUserId: session.user.id,
    updatedAt: new Date().toISOString(),
  };

  await db.update(events).set(nextValues).where(eq(events.id, existing.id));

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "event",
    entityId: existing.id,
    action: "update",
    summary: `Updated event ${nextValues.name}`,
    before: {
      name: existing.name,
      startAt: existing.startAt,
      venueName: existing.venueName,
      status: existing.status,
    },
    after: {
      name: nextValues.name,
      startAt: nextValues.startAt,
      venueName: nextValues.venueName,
      status: nextValues.status,
    },
    reversible: true,
  });

  return NextResponse.json({ ok: true, version: nextValues.version });
}
