import crypto from "node:crypto";
import { cookies } from "next/headers";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db } from "@/db";
import { memberships, sessions, users, workspaces } from "@/db/schema";
import { PermissionContext, WorkspaceRole } from "./permissions";

const SESSION_COOKIE_NAME = "nuptialos_session";
const SESSION_TTL_DAYS = 14;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export function hashToken(token: string): string {
  const secret = process.env.SESSION_SECRET || "nuptialos-dev-secret";
  return crypto.createHmac("sha256", secret).update(token).digest("hex");
}

export async function createSession(
  userId: string,
  activeWorkspaceId: string | null
): Promise<{ token: string; expiresAt: string }> {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(
    Date.now() + SESSION_TTL_DAYS * 86_400_000
  ).toISOString();

  await db.insert(sessions).values({
    id: crypto.randomUUID(),
    userId,
    activeWorkspaceId,
    tokenHash,
    expiresAt,
  });

  return { token, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: string) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expiresAt),
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (token) {
    await db
      .update(sessions)
      .set({ revokedAt: new Date().toISOString() })
      .where(eq(sessions.tokenHash, hashToken(token)));
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export interface AuthSession {
  sessionId: string;
  user: {
    id: string;
    email: string;
    name: string;
  };
  workspace: {
    id: string;
    name: string;
    slug: string;
    timezone: string;
    weddingDate: string | null;
  };
  membership: PermissionContext & {
    id: string;
    status: string;
  };
}

export async function getAuthSession(): Promise<AuthSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const nowIso = new Date().toISOString();
  const tokenHash = hashToken(token);

  const [session] = await db
    .select()
    .from(sessions)
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, nowIso)
      )
    )
    .limit(1);

  if (!session) return null;

  const [user] = await db
    .select({ id: users.id, email: users.email, name: users.name })
    .from(users)
    .where(eq(users.id, session.userId))
    .limit(1);

  if (!user) return null;

  // Find active membership in activeWorkspaceId or fallback to first active membership
  const activeMemberships = await db
    .select({
      membership: memberships,
      workspace: workspaces,
    })
    .from(memberships)
    .innerJoin(workspaces, eq(memberships.workspaceId, workspaces.id))
    .where(
      and(
        eq(memberships.userId, user.id),
        eq(memberships.status, "active"),
        isNull(workspaces.archivedAt)
      )
    );

  if (activeMemberships.length === 0) return null;

  const selected =
    activeMemberships.find(
      (m) => m.workspace.id === session.activeWorkspaceId
    ) ?? activeMemberships[0];

  return {
    sessionId: session.id,
    user,
    workspace: {
      id: selected.workspace.id,
      name: selected.workspace.name,
      slug: selected.workspace.slug,
      timezone: selected.workspace.timezone,
      weddingDate: selected.workspace.weddingDate,
    },
    membership: {
      id: selected.membership.id,
      role: selected.membership.role as WorkspaceRole,
      status: selected.membership.status,
      canViewContactDetails: selected.membership.canViewContactDetails,
      canViewSensitiveNotes: selected.membership.canViewSensitiveNotes,
      canViewRoomRates: selected.membership.canViewRoomRates,
      canExportData: selected.membership.canExportData,
    },
  };
}
