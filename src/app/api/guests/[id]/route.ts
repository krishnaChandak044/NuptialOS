import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { guests, users } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditGuests } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";
import { isValidIsoDate } from "@/lib/dates";

const updateGuestSchema = z.object({
  version: z.number().int().positive(),
  forceOverwrite: z.boolean().optional(),
  displayName: z.string().trim().min(1).max(120).optional(),
  preferredName: z.string().trim().max(80).nullable().optional(),
  groupId: z.string().nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  email: z.string().trim().email().or(z.literal("")).nullable().optional(),
  preferredChannel: z.enum(["whatsapp", "phone", "sms", "email"]).optional(),
  side: z.enum(["bride", "groom", "shared", "vendor"]).optional(),
  arrivalDate: z.string().nullable().optional(),
  departureDate: z.string().nullable().optional(),
  accommodationNeeded: z.boolean().optional(),
  accessibilityNeedFlag: z.boolean().optional(),
  dietaryNeedFlag: z.boolean().optional(),
  restrictedNotes: z.string().trim().max(500).nullable().optional(),
  publicNotes: z.string().trim().max(500).nullable().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditGuests(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = updateGuestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid update payload." },
      { status: 400 }
    );
  }

  const [existing] = await db
    .select()
    .from(guests)
    .where(
      and(
        eq(guests.id, id),
        eq(guests.workspaceId, session.workspace.id),
        isNull(guests.archivedAt)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Guest not found." }, { status: 404 });
  }

  const data = parsed.data;

  // Optimistic concurrency check (docs/05-data-consistency.md)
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
        error: `This guest record was updated by ${updater?.name || "another coordinator"} while you were editing.`,
        code: "VERSION_CONFLICT",
        serverRecord: {
          ...existing,
          phone: session.membership.canViewContactDetails
            ? existing.phone
            : null,
          email: session.membership.canViewContactDetails
            ? existing.email
            : null,
          restrictedNotes: session.membership.canViewSensitiveNotes
            ? existing.restrictedNotes
            : null,
          updatedByName: updater?.name || "Another user",
        },
      },
      { status: 409 }
    );
  }

  const nextArrival =
    data.arrivalDate !== undefined
      ? data.arrivalDate?.trim() || null
      : existing.arrivalDate;
  const nextDeparture =
    data.departureDate !== undefined
      ? data.departureDate?.trim() || null
      : existing.departureDate;

  if (nextArrival && !isValidIsoDate(nextArrival)) {
    return NextResponse.json(
      { error: "Arrival date must be YYYY-MM-DD." },
      { status: 400 }
    );
  }
  if (nextDeparture && !isValidIsoDate(nextDeparture)) {
    return NextResponse.json(
      { error: "Departure date must be YYYY-MM-DD." },
      { status: 400 }
    );
  }
  if (nextArrival && nextDeparture && nextDeparture < nextArrival) {
    return NextResponse.json(
      { error: "Departure date cannot be before arrival date." },
      { status: 400 }
    );
  }

  const updates: Partial<typeof guests.$inferInsert> = {
    displayName: data.displayName ?? existing.displayName,
    preferredName:
      data.preferredName !== undefined
        ? data.preferredName
        : existing.preferredName,
    groupId: data.groupId !== undefined ? data.groupId : existing.groupId,
    preferredChannel: data.preferredChannel ?? existing.preferredChannel,
    side: data.side ?? existing.side,
    arrivalDate: nextArrival,
    departureDate: nextDeparture,
    accommodationNeeded:
      data.accommodationNeeded ?? existing.accommodationNeeded,
    accessibilityNeedFlag:
      data.accessibilityNeedFlag ?? existing.accessibilityNeedFlag,
    dietaryNeedFlag: data.dietaryNeedFlag ?? existing.dietaryNeedFlag,
    publicNotes:
      data.publicNotes !== undefined ? data.publicNotes : existing.publicNotes,
    version: existing.version + 1,
    updatedByUserId: session.user.id,
    updatedAt: new Date().toISOString(),
  };

  if (session.membership.canViewContactDetails) {
    if (data.phone !== undefined) updates.phone = data.phone || null;
    if (data.email !== undefined) updates.email = data.email || null;
  }

  if (
    session.membership.canViewSensitiveNotes &&
    data.restrictedNotes !== undefined
  ) {
    updates.restrictedNotes = data.restrictedNotes || null;
  }

  await db.update(guests).set(updates).where(eq(guests.id, existing.id));

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "guest",
    entityId: existing.id,
    action: "update",
    summary: `Updated guest ${updates.displayName}`,
    before: {
      displayName: existing.displayName,
      preferredName: existing.preferredName,
      groupId: existing.groupId,
      preferredChannel: existing.preferredChannel,
      side: existing.side,
      arrivalDate: existing.arrivalDate,
      departureDate: existing.departureDate,
      accommodationNeeded: existing.accommodationNeeded,
      accessibilityNeedFlag: existing.accessibilityNeedFlag,
      dietaryNeedFlag: existing.dietaryNeedFlag,
      publicNotes: existing.publicNotes,
    },
    after: {
      displayName: updates.displayName,
      preferredName: updates.preferredName,
      groupId: updates.groupId,
      preferredChannel: updates.preferredChannel,
      side: updates.side,
      arrivalDate: updates.arrivalDate,
      departureDate: updates.departureDate,
      accommodationNeeded: updates.accommodationNeeded,
      accessibilityNeedFlag: updates.accessibilityNeedFlag,
      dietaryNeedFlag: updates.dietaryNeedFlag,
      publicNotes: updates.publicNotes,
    },
    reversible: true,
  });

  return NextResponse.json({ ok: true, version: updates.version });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditGuests(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const [existing] = await db
    .select()
    .from(guests)
    .where(
      and(
        eq(guests.id, id),
        eq(guests.workspaceId, session.workspace.id),
        isNull(guests.archivedAt)
      )
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Guest not found." }, { status: 404 });
  }

  const archivedAt = new Date().toISOString();
  await db
    .update(guests)
    .set({
      archivedAt,
      version: existing.version + 1,
      updatedByUserId: session.user.id,
      updatedAt: archivedAt,
    })
    .where(eq(guests.id, existing.id));

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "guest",
    entityId: existing.id,
    action: "archive",
    summary: `Archived guest ${existing.displayName}`,
    before: { archivedAt: null },
    after: { archivedAt },
    reversible: true,
  });

  return NextResponse.json({ ok: true });
}
