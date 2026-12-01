import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { memberships, users } from "@/db/schema";
import { getAuthSession, hashPassword } from "@/lib/auth";
import { canManageMembers, ROLE_DEFAULTS } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const addMemberSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100).default("nuptialos-demo"),
  role: z.enum([
    "planning_lead",
    "family_coordinator",
    "accommodation_coordinator",
    "guest_helper",
    "day_of_coordinator",
    "viewer",
  ]),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageMembers(session.membership.role)) {
    return NextResponse.json(
      { error: "Only a planning lead can add or manage team members." },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = addMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid member details." },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase();
  let [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (!user) {
    const userId = crypto.randomUUID();
    await db.insert(users).values({
      id: userId,
      email,
      name: parsed.data.name,
      passwordHash: hashPassword(parsed.data.password),
    });
    [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
  }

  const [existingMembership] = await db
    .select()
    .from(memberships)
    .where(
      and(
        eq(memberships.workspaceId, session.workspace.id),
        eq(memberships.userId, user.id)
      )
    )
    .limit(1);

  const defaults = ROLE_DEFAULTS[parsed.data.role];

  if (existingMembership) {
    await db
      .update(memberships)
      .set({
        role: parsed.data.role,
        status: "active",
        ...defaults,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(memberships.id, existingMembership.id));
  } else {
    await db.insert(memberships).values({
      id: crypto.randomUUID(),
      workspaceId: session.workspace.id,
      userId: user.id,
      role: parsed.data.role,
      status: "active",
      ...defaults,
    });
  }

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "membership",
    entityId: user.id,
    action: "create",
    summary: `Granted ${parsed.data.role.replaceAll("_", " ")} access to ${user.name}`,
    reversible: false,
  });

  return NextResponse.json({ ok: true }, { status: 201 });
}
