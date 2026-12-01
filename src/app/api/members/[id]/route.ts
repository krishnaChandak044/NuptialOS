import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { memberships, sessions, users } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canManageMembers, ROLE_DEFAULTS } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const updateMemberSchema = z.object({
  role: z
    .enum([
      "planning_lead",
      "family_coordinator",
      "accommodation_coordinator",
      "guest_helper",
      "day_of_coordinator",
      "viewer",
    ])
    .optional(),
  status: z.enum(["active", "revoked"]).optional(),
  canViewContactDetails: z.boolean().optional(),
  canViewSensitiveNotes: z.boolean().optional(),
  canViewRoomRates: z.boolean().optional(),
  canExportData: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageMembers(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid membership update." },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select()
    .from(memberships)
    .where(
      and(
        eq(memberships.id, id),
        eq(memberships.workspaceId, session.workspace.id)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Member not found." }, { status: 404 });
  }

  if (existing.userId === session.user.id && parsed.data.status === "revoked") {
    return NextResponse.json(
      { error: "You cannot revoke your own planning lead access." },
      { status: 400 }
    );
  }

  const roleDefaults = parsed.data.role
    ? ROLE_DEFAULTS[parsed.data.role]
    : undefined;

  const now = new Date().toISOString();
  await db
    .update(memberships)
    .set({
      role: parsed.data.role ?? existing.role,
      status: parsed.data.status ?? existing.status,
      canViewContactDetails:
        parsed.data.canViewContactDetails ??
        roleDefaults?.canViewContactDetails ??
        existing.canViewContactDetails,
      canViewSensitiveNotes:
        parsed.data.canViewSensitiveNotes ??
        roleDefaults?.canViewSensitiveNotes ??
        existing.canViewSensitiveNotes,
      canViewRoomRates:
        parsed.data.canViewRoomRates ??
        roleDefaults?.canViewRoomRates ??
        existing.canViewRoomRates,
      canExportData:
        parsed.data.canExportData ??
        roleDefaults?.canExportData ??
        existing.canExportData,
      updatedAt: now,
    })
    .where(eq(memberships.id, existing.id));

  // Immediately revoke active sessions when access is revoked
  if (parsed.data.status === "revoked") {
    await db
      .update(sessions)
      .set({ revokedAt: now })
      .where(eq(sessions.userId, existing.userId));
  }

  const [memberUser] = await db
    .select({ name: users.name })
    .from(users)
    .where(eq(users.id, existing.userId))
    .limit(1);

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "membership",
    entityId: existing.id,
    action: "update",
    summary: `Updated access for ${memberUser?.name || "team member"} (${parsed.data.status ?? parsed.data.role ?? "permissions"})`,
    reversible: false,
  });

  return NextResponse.json({ ok: true });
}
