import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { idempotencyKeys } from "@/db/schema";

export async function checkIdempotency(
  key: string | null,
  workspaceId: string,
  userId: string,
  route: string
): Promise<NextResponse | null> {
  if (!key) return null;
  const [existing] = await db
    .select()
    .from(idempotencyKeys)
    .where(
      and(
        eq(idempotencyKeys.key, key),
        eq(idempotencyKeys.workspaceId, workspaceId),
        eq(idempotencyKeys.userId, userId),
        eq(idempotencyKeys.route, route)
      )
    )
    .limit(1);

  if (!existing) return null;
  return new NextResponse(existing.responseBody, {
    status: existing.responseStatus,
    headers: {
      "Content-Type": "application/json",
      "X-Idempotent-Replay": "true",
    },
  });
}

export async function saveIdempotency(
  key: string | null,
  workspaceId: string,
  userId: string,
  route: string,
  status: number,
  body: unknown
) {
  if (!key) return;
  const serialized = JSON.stringify(body);
  await db
    .insert(idempotencyKeys)
    .values({
      key,
      workspaceId,
      userId,
      route,
      responseStatus: status,
      responseBody: serialized,
    })
    .onConflictDoNothing();
}
