import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import {
  accommodationRequests,
  events,
  guestGroups,
  guests,
  rsvps,
} from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditGuests } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";
import { findPotentialDuplicates } from "@/lib/duplicates";
import { checkIdempotency, saveIdempotency } from "@/lib/idempotency";
import { isValidIsoDate } from "@/lib/dates";

const createGuestSchema = z.object({
  displayName: z.string().trim().min(1, "Guest name is required").max(120),
  preferredName: z.string().trim().max(80).optional().nullable(),
  groupId: z.string().optional().nullable(),
  newGroupName: z.string().trim().max(100).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email().optional().or(z.literal("")).nullable(),
  preferredChannel: z
    .enum(["whatsapp", "phone", "sms", "email"])
    .default("whatsapp"),
  side: z.enum(["bride", "groom", "shared", "vendor"]).default("shared"),
  arrivalDate: z.string().optional().nullable(),
  departureDate: z.string().optional().nullable(),
  accommodationNeeded: z.boolean().default(false),
  accessibilityNeedFlag: z.boolean().default(false),
  dietaryNeedFlag: z.boolean().default(false),
  restrictedNotes: z.string().trim().max(500).optional().nullable(),
  publicNotes: z.string().trim().max(500).optional().nullable(),
  initialRsvpEventId: z.string().optional().nullable(),
  initialRsvpState: z
    .enum(["pending", "attending", "declined", "tentative"])
    .optional(),
  confirmDuplicate: z.boolean().default(false),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditGuests(session.membership.role)) {
    return NextResponse.json(
      { error: "Your role does not permit creating guests." },
      { status: 403 }
    );
  }

  const idempKey = req.headers.get("idempotency-key");
  const replay = await checkIdempotency(
    idempKey,
    session.workspace.id,
    session.user.id,
    "POST:/api/guests"
  );
  if (replay) return replay;

  const body = await req.json();
  const parsed = createGuestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || "Invalid guest input.",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const arrivalDate = data.arrivalDate?.trim() || null;
  const departureDate = data.departureDate?.trim() || null;

  if (arrivalDate && !isValidIsoDate(arrivalDate)) {
    return NextResponse.json(
      { error: "Arrival date must be YYYY-MM-DD." },
      { status: 400 }
    );
  }
  if (departureDate && !isValidIsoDate(departureDate)) {
    return NextResponse.json(
      { error: "Departure date must be YYYY-MM-DD." },
      { status: 400 }
    );
  }
  if (arrivalDate && departureDate && departureDate < arrivalDate) {
    return NextResponse.json(
      { error: "Departure date cannot be before arrival date." },
      { status: 400 }
    );
  }

  // Check for likely duplicates unless user explicitly confirmed creating anyway
  const existingGuests = await db
    .select({
      id: guests.id,
      displayName: guests.displayName,
      phone: guests.phone,
      email: guests.email,
    })
    .from(guests)
    .where(
      and(
        eq(guests.workspaceId, session.workspace.id),
        isNull(guests.archivedAt),
        isNull(guests.mergedIntoGuestId)
      )
    );

  const duplicates = findPotentialDuplicates(
    {
      displayName: data.displayName,
      phone: data.phone || null,
      email: data.email || null,
    },
    existingGuests
  );

  if (duplicates.length > 0 && !data.confirmDuplicate) {
    return NextResponse.json(
      {
        error: "Likely duplicate guest found. Review matches or confirm creation.",
        code: "POTENTIAL_DUPLICATE",
        duplicates,
      },
      { status: 409 }
    );
  }

  let resolvedGroupId = data.groupId || null;
  if (!resolvedGroupId && data.newGroupName) {
    resolvedGroupId = crypto.randomUUID();
    await db.insert(guestGroups).values({
      id: resolvedGroupId,
      workspaceId: session.workspace.id,
      name: data.newGroupName,
      updatedByUserId: session.user.id,
    });
  }

  const guestId = crypto.randomUUID();
  const now = new Date().toISOString();

  await db.insert(guests).values({
    id: guestId,
    workspaceId: session.workspace.id,
    groupId: resolvedGroupId,
    displayName: data.displayName,
    preferredName: data.preferredName || null,
    phone: session.membership.canViewContactDetails ? data.phone || null : null,
    email: session.membership.canViewContactDetails ? data.email || null : null,
    preferredChannel: data.preferredChannel,
    side: data.side,
    arrivalDate,
    departureDate,
    accommodationNeeded: data.accommodationNeeded,
    accessibilityNeedFlag: data.accessibilityNeedFlag,
    dietaryNeedFlag: data.dietaryNeedFlag,
    restrictedNotes: session.membership.canViewSensitiveNotes
      ? data.restrictedNotes || null
      : null,
    publicNotes: data.publicNotes || null,
    version: 1,
    updatedByUserId: session.user.id,
    createdAt: now,
    updatedAt: now,
  });

  if (data.initialRsvpEventId && data.initialRsvpState) {
    const [evt] = await db
      .select({ id: events.id })
      .from(events)
      .where(
        and(
          eq(events.id, data.initialRsvpEventId),
          eq(events.workspaceId, session.workspace.id)
        )
      )
      .limit(1);
    if (evt) {
      await db.insert(rsvps).values({
        id: crypto.randomUUID(),
        workspaceId: session.workspace.id,
        guestId,
        eventId: evt.id,
        responseState: data.initialRsvpState,
        partyCount: 1,
        responseSource: "coordinator",
        updatedByUserId: session.user.id,
      });
    }
  }

  // Auto-open an accommodation request if accommodation is needed and dates are present
  if (
    data.accommodationNeeded &&
    arrivalDate &&
    departureDate &&
    departureDate > arrivalDate
  ) {
    await db.insert(accommodationRequests).values({
      id: crypto.randomUUID(),
      workspaceId: session.workspace.id,
      guestId,
      groupId: resolvedGroupId,
      partySize: 1,
      checkInDate: arrivalDate,
      checkOutDate: departureDate,
      accessibleRequired: data.accessibilityNeedFlag,
      cotRequired: false,
      status: "needs_review",
      ownerUserId: session.user.id,
      updatedByUserId: session.user.id,
    });
  }

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "guest",
    entityId: guestId,
    action: "create",
    summary: `Added guest ${data.displayName}`,
    after: {
      id: guestId,
      displayName: data.displayName,
      arrivalDate,
      departureDate,
      accommodationNeeded: data.accommodationNeeded,
    },
    reversible: true,
  });

  const payload = { id: guestId, ok: true };
  await saveIdempotency(
    idempKey,
    session.workspace.id,
    session.user.id,
    "POST:/api/guests",
    201,
    payload
  );

  return NextResponse.json(payload, { status: 201 });
}
