import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { incidents } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditIncidents } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const patchIncidentSchema = z.object({
  version: z.number().int().positive(),
  status: z.enum(["open", "in_progress", "resolved"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditIncidents(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = patchIncidentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(incidents)
    .where(
      and(eq(incidents.id, id), eq(incidents.workspaceId, session.workspace.id))
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Issue not found." }, { status: 404 });
  }

  await db
    .update(incidents)
    .set({
      status: parsed.data.status,
      version: existing.version + 1,
      updatedByUserId: session.user.id,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(incidents.id, existing.id));

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "incident",
    entityId: existing.id,
    action: "update",
    summary: `Marked issue "${existing.title}" ${parsed.data.status.replace("_", " ")}`,
    reversible: false,
  });

  return NextResponse.json({ ok: true, version: existing.version + 1 });
}
