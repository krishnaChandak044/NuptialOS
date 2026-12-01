import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { vendors } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditVendors, canViewFinances } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const createVendorSchema = z.object({
  name: z.string().trim().min(1).max(140),
  category: z
    .enum([
      "venue",
      "catering",
      "decor",
      "photography",
      "music",
      "transport",
      "hospitality",
      "other",
    ])
    .default("other"),
  contactName: z.string().trim().max(100).optional().nullable(),
  contactPhone: z.string().trim().max(50).optional().nullable(),
  contactEmail: z.string().trim().email().or(z.literal("")).optional().nullable(),
  agreementStatus: z
    .enum(["quoted", "contracted", "deposit_paid", "settled", "disputed"])
    .default("quoted"),
  plannedAmountCents: z.number().int().min(0).default(0),
  paidAmountCents: z.number().int().min(0).default(0),
  currency: z.string().trim().max(10).default("INR"),
  dueDate: z.string().optional().nullable(),
  notes: z.string().trim().max(400).optional().nullable(),
});

export async function POST(req: Request) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditVendors(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createVendorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid vendor payload." },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const showFin = canViewFinances(
    session.membership.role,
    session.membership.canViewRoomRates
  );
  const id = crypto.randomUUID();
  const planned = showFin ? data.plannedAmountCents : 0;
  const paid = showFin ? data.paidAmountCents : 0;

  await db.insert(vendors).values({
    id,
    workspaceId: session.workspace.id,
    name: data.name,
    category: data.category,
    contactName: data.contactName || null,
    contactPhone: data.contactPhone || null,
    contactEmail: data.contactEmail || null,
    agreementStatus: data.agreementStatus,
    plannedAmountCents: planned,
    paidAmountCents: paid,
    dueAmountCents: Math.max(0, planned - paid),
    currency: data.currency,
    dueDate: data.dueDate || null,
    notes: data.notes || null,
    updatedByUserId: session.user.id,
  });

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "vendor",
    entityId: id,
    action: "create",
    summary: `Added vendor ${data.name} (${data.category})`,
    reversible: false,
  });

  return NextResponse.json({ id, ok: true }, { status: 201 });
}
