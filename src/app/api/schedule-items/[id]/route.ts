import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { scheduleItems } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditEvents } from "@/lib/permissions";

const updateSchema = z.object({
  version: z.number().int().positive(),
  status: z.enum(["pending", "ready", "in_progress", "completed", "delayed"]),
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
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(scheduleItems)
    .where(
      and(
        eq(scheduleItems.id, id),
        eq(scheduleItems.workspaceId, session.workspace.id)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Item not found." }, { status: 404 });
  }

  await db
    .update(scheduleItems)
    .set({
      status: parsed.data.status,
      version: existing.version + 1,
      updatedByUserId: session.user.id,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(scheduleItems.id, existing.id));

  return NextResponse.json({ ok: true, version: existing.version + 1 });
}
