import crypto from "node:crypto";
import { db } from "@/db";
import { auditEvents } from "@/db/schema";

const SENSITIVE_KEYS = new Set([
  "restrictedNotes",
  "passwordHash",
  "tokenHash",
  "phone",
  "email",
]);

/**
 * Redact sensitive personal fields before persisting to broad audit feeds.
 */
export function redactSnapshot(
  obj: Record<string, unknown> | null | undefined
): string | null {
  if (!obj) return null;
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k)) {
      clean[k] = v ? "[redacted]" : null;
    } else {
      clean[k] = v;
    }
  }
  return JSON.stringify(clean);
}

export async function recordAuditEvent(params: {
  workspaceId: string;
  actorUserId: string;
  actorName: string;
  entityType: string;
  entityId: string;
  action: string;
  summary: string;
  before?: Record<string, unknown> | null;
  after?: Record<string, unknown> | null;
  reversible?: boolean;
}) {
  await db.insert(auditEvents).values({
    id: crypto.randomUUID(),
    workspaceId: params.workspaceId,
    actorUserId: params.actorUserId,
    actorName: params.actorName,
    entityType: params.entityType,
    entityId: params.entityId,
    action: params.action,
    summary: params.summary,
    beforeSnapshot: redactSnapshot(params.before),
    afterSnapshot: redactSnapshot(params.after),
    reversible: Boolean(params.reversible),
    createdAt: new Date().toISOString(),
  });
}
