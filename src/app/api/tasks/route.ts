import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { tasks } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditTasks } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";
import { isValidIsoDate } from "@/lib/dates";
import { checkIdempotency, saveIdempotency } from "@/lib/idempotency";

const createTaskSchema = z.object({
  title: z.string().trim().min(1, "Task title is required").max(160),
  description: z.string().trim().max(1000).optional().nullable(),
  ownerUserId: z.string().optional().nullable(),
  eventId: z.string().optional().nullable(),
  guestId: z.string().optional().nullable(),
  propertyId: z.string().optional().nullable(),
  dueDate: z.string().optional().nullable(),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  status: z
    .enum(["not_started", "in_progress", "done", "blocked", "cancelled"])
    .default("not_started"),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditTasks(session.membership.role)) {
    return NextResponse.json(
      { error: "Your role cannot create tasks." },
      { status: 403 }
    );
  }

  const idempKey = req.headers.get("idempotency-key");
  const replay = await checkIdempotency(
    idempKey,
    session.workspace.id,
    session.user.id,
    "POST:/api/tasks"
  );
  if (replay) return replay;

  const body = await req.json();
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid task input." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const dueDate = data.dueDate?.trim() || null;
  if (dueDate && !isValidIsoDate(dueDate)) {
    return NextResponse.json(
      { error: "Due date must be YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  await db.insert(tasks).values({
    id,
    workspaceId: session.workspace.id,
    title: data.title,
    description: data.description || null,
    ownerUserId: data.ownerUserId || null,
    eventId: data.eventId || null,
    guestId: data.guestId || null,
    propertyId: data.propertyId || null,
    dueDate,
    priority: data.priority,
    status: data.status,
    updatedByUserId: session.user.id,
    createdAt: now,
    updatedAt: now,
  });

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "task",
    entityId: id,
    action: "create",
    summary: `Created task "${data.title}"`,
    after: { id, title: data.title, status: data.status, dueDate },
    reversible: true,
  });

  const payload = { id, ok: true };
  await saveIdempotency(
    idempKey,
    session.workspace.id,
    session.user.id,
    "POST:/api/tasks",
    201,
    payload
  );

  return NextResponse.json(payload, { status: 201 });
}
