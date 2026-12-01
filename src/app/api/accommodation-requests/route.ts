import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { accommodationRequests, guests } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditGuests } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";
import { isValidIsoDate } from "@/lib/dates";

const createRequestSchema = z.object({
  guestId: z.string().min(1),
  preferredPropertyId: z.string().optional().nullable(),
  partySize: z.number().int().min(1).max(10).default(1),
  checkInDate: z.string(),
  checkOutDate: z.string(),
  accessibleRequired: z.boolean().default(false),
  cotRequired: z.boolean().default(false),
  restrictedNotes: z.string().trim().max(500).optional().nullable(),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditGuests(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid accommodation request." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (
    !isValidIsoDate(data.checkInDate) ||
    !isValidIsoDate(data.checkOutDate) ||
    data.checkOutDate <= data.checkInDate
  ) {
    return NextResponse.json(
      { error: "Check-out date must be after check-in date." },
      { status: 400 }
    );
  }

  const [guest] = await db
    .select()
    .from(guests)
    .where(
      and(
        eq(guests.id, data.guestId),
        eq(guests.workspaceId, session.workspace.id)
      )
    )
    .limit(1);

  if (!guest) {
    return NextResponse.json({ error: "Guest not found." }, { status: 404 });
  }

  const id = crypto.randomUUID();
  await db.insert(accommodationRequests).values({
    id,
    workspaceId: session.workspace.id,
    guestId: guest.id,
    groupId: guest.groupId,
    preferredPropertyId: data.preferredPropertyId || null,
    partySize: data.partySize,
    checkInDate: data.checkInDate,
    checkOutDate: data.checkOutDate,
    accessibleRequired: data.accessibleRequired,
    cotRequired: data.cotRequired,
    status: "needs_review",
    ownerUserId: session.user.id,
    restrictedNotes: session.membership.canViewSensitiveNotes
      ? data.restrictedNotes || null
      : null,
    updatedByUserId: session.user.id,
  });

  // Also ensure guest flags stay consistent
  await db
    .update(guests)
    .set({
      accommodationNeeded: true,
      arrivalDate: guest.arrivalDate || data.checkInDate,
      departureDate: guest.departureDate || data.checkOutDate,
      updatedByUserId: session.user.id,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(guests.id, guest.id));

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "accommodation_request",
    entityId: id,
    action: "create",
    summary: `Created room request for ${guest.displayName} (${data.checkInDate} to ${data.checkOutDate})`,
    after: { id, partySize: data.partySize },
    reversible: false,
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}
