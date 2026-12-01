import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { memberships, users, workspaces } from "@/db/schema";
import {
  createSession,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { seedDatabase } from "@/db/seed";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    // Ensure demo workspace is available on first run if empty
    await seedDatabase();

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email address and password." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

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

    if (activeMemberships.length === 0) {
      return NextResponse.json(
        {
          error:
            "Your access to this workspace has been revoked or is not active yet.",
        },
        { status: 403 }
      );
    }

    const { token, expiresAt } = await createSession(
      user.id,
      activeMemberships[0].workspace.id
    );
    await setSessionCookie(token, expiresAt);

    return NextResponse.json({
      user: { id: user.id, email: user.email, name: user.name },
      workspaceId: activeMemberships[0].workspace.id,
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Unable to sign in right now." },
      { status: 500 }
    );
  }
}
