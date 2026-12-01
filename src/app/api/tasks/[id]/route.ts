import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { tasks, users } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditTasks } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";
import { isValidIsoDate } from "@/lib/dates";

const updateTaskSchema = z.object({
  version: z.number().int().positive(),
  forceOverwrite: z.boolean().optional(),
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  ownerUserId: z.string().nullable().optional(),
  dueDate: z.string().nullable().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  status: z
    .enum(["not_started", "in_progress", "done", "blocked", "cancelled"])
    .optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditTasks(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid task update." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(tasks)
    .where(
      and(
        eq(tasks.id, id),
        eq(tasks.workspaceId, session.workspace.id),
        isNull(tasks.archivedAt)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Task not found." }, { status: 404 });
  }

  const data = parsed.data;
  if (existing.version !== data.version && !data.forceOverwrite) {
    const [updater] = existing.updatedByUserId
      ? await db
          .select({ name: users.name })
          .from(users)
          .where(eq(users.id, existing.updatedByUserId))
          .limit(1)
      : [];
    return NextResponse.json(
      {
        error: `Task was modified by ${updater?.name || "another team member"}.`,
        code: "VERSION_CONFLICT",
        serverRecord: existing,
      },
      { status: 409 }
    );
  }

  const nextDue =
    data.dueDate !== undefined ? data.dueDate?.trim() || null : existing.dueDate;
  if (nextDue && !isValidIsoDate(nextDue)) {
    return NextResponse.json(
      { error: "Due date must be YYYY-MM-DD." },
      { status: 400 }
    );
  }

  const nextValues = {
    title: data.title ?? existing.title,
    description:
      data.description !== undefined ? data.description : existing.description,
    ownerUserId:
      data.ownerUserId !== undefined ? data.ownerUserId : existing.ownerUserId,
    dueDate: nextDue,
    priority: data.priority ?? existing.priority,
    status: data.status ?? existing.status,
    version: existing.version + 1,
    updatedByUserId: session.user.id,
    updatedAt: new Date().toISOString(),
  };

  await db.update(tasks).set(nextValues).where(eq(tasks.id, existing.id));

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "task",
    entityId: existing.id,
    action: "update",
    summary: `Updated task "${nextValues.title}" (${nextValues.status.replace("_", " ")})`,
    before: {
      title: existing.title,
      status: existing.status,
      ownerUserId: existing.ownerUserId,
      dueDate: existing.dueDate,
      priority: existing.priority,
    },
    after: {
      title: nextValues.title,
      status: nextValues.status,
      ownerUserId: nextValues.ownerUserId,
      dueDate: nextValues.dueDate,
      priority: nextValues.priority,
    },
    reversible: true,
  });

  return NextResponse.json({ ok: true, version: nextValues.version });
}
