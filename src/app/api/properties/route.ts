import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { properties, roomAllocations, roomTypes } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditRooms } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";
import { isValidIsoDate } from "@/lib/dates";

const createPropertyAndBlockSchema = z.object({
  mode: z.enum(["property_with_block", "block_only"]),
  propertyId: z.string().optional(),
  propertyName: z.string().trim().min(1).max(120).optional(),
  address: z.string().trim().max(300).optional().nullable(),
  contactName: z.string().trim().max(120).optional().nullable(),
  contactPhone: z.string().trim().max(50).optional().nullable(),
  contactEmail: z.string().trim().email().or(z.literal("")).optional().nullable(),
  bookingDeadline: z.string().optional().nullable(),
  roomTypeName: z.string().trim().min(1).max(100),
  maxOccupancy: z.number().int().min(1).max(12).default(2),
  accessible: z.boolean().default(false),
  cotAvailable: z.boolean().default(false),
  ratePerNightCents: z.number().int().min(0).optional().nullable(),
  currency: z.string().trim().max(10).default("INR"),
  blockLabel: z.string().trim().min(1).max(120),
  quantityTotal: z.number().int().min(1).max(200),
  startDate: z.string(),
  endDate: z.string(),
  releaseDate: z.string().optional().nullable(),
  blockReference: z.string().trim().max(80).optional().nullable(),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditRooms(session.membership.role)) {
    return NextResponse.json(
      { error: "Your role cannot modify room inventory." },
      { status: 403 }
    );
  }

  const body = await req.json();
  const parsed = createPropertyAndBlockSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid property/block input." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  if (
    !isValidIsoDate(data.startDate) ||
    !isValidIsoDate(data.endDate) ||
    data.endDate <= data.startDate
  ) {
    return NextResponse.json(
      { error: "Block end date must be after start date." },
      { status: 400 }
    );
  }

  let propertyId = data.propertyId;
  if (data.mode === "property_with_block") {
    if (!data.propertyName) {
      return NextResponse.json(
        { error: "Property name is required." },
        { status: 400 }
      );
    }
    propertyId = crypto.randomUUID();
    await db.insert(properties).values({
      id: propertyId,
      workspaceId: session.workspace.id,
      name: data.propertyName,
      address: data.address || null,
      contactName: data.contactName || null,
      contactPhone: data.contactPhone || null,
      contactEmail: data.contactEmail || null,
      bookingDeadline: data.bookingDeadline || null,
      updatedByUserId: session.user.id,
    });
  } else if (!propertyId) {
    return NextResponse.json(
      { error: "Select an existing property." },
      { status: 400 }
    );
  }

  const roomTypeId = crypto.randomUUID();
  await db.insert(roomTypes).values({
    id: roomTypeId,
    workspaceId: session.workspace.id,
    propertyId,
    name: data.roomTypeName,
    maxOccupancy: data.maxOccupancy,
    accessible: data.accessible,
    cotAvailable: data.cotAvailable,
    ratePerNightCents: session.membership.canViewRoomRates
      ? data.ratePerNightCents ?? null
      : null,
    currency: data.currency,
  });

  const allocationId = crypto.randomUUID();
  await db.insert(roomAllocations).values({
    id: allocationId,
    workspaceId: session.workspace.id,
    propertyId,
    roomTypeId,
    label: data.blockLabel,
    quantityTotal: data.quantityTotal,
    startDate: data.startDate,
    endDate: data.endDate,
    releaseDate: data.releaseDate || null,
    blockReference: data.blockReference || null,
    status: "active",
    updatedByUserId: session.user.id,
  });

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "room_allocation",
    entityId: allocationId,
    action: "create",
    summary: `Added room block "${data.blockLabel}" (${data.quantityTotal} × ${data.roomTypeName})`,
    after: { allocationId, quantityTotal: data.quantityTotal },
    reversible: false,
  });

  return NextResponse.json(
    { ok: true, propertyId, roomTypeId, allocationId },
    { status: 201 }
  );
}
