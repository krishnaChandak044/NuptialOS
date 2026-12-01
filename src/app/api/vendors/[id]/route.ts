import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { vendors } from "@/db/schema";
import { getAuthSession } from "@/lib/auth";
import { canEditVendors, canViewFinances } from "@/lib/permissions";
import { recordAuditEvent } from "@/lib/audit";

const patchVendorSchema = z.object({
  version: z.number().int().positive(),
  agreementStatus: z
    .enum(["quoted", "contracted", "deposit_paid", "settled", "disputed"])
    .optional(),
  paidAmountCents: z.number().int().min(0).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canEditVendors(session.membership.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  const body = await req.json();
  const parsed = patchVendorSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid vendor update." }, { status: 400 });
  }

  const [existing] = await db
    .select()
    .from(vendors)
    .where(
      and(eq(vendors.id, id), eq(vendors.workspaceId, session.workspace.id))
    )
    .limit(1);

  if (!existing) {
    return NextResponse.json({ error: "Vendor not found." }, { status: 404 });
  }

  const showFin = canViewFinances(
    session.membership.role,
    session.membership.canViewRoomRates
  );
  const nextPaid =
    showFin && parsed.data.paidAmountCents !== undefined
      ? parsed.data.paidAmountCents
      : existing.paidAmountCents;
  const nextDue = Math.max(0, existing.plannedAmountCents - nextPaid);

  await db
    .update(vendors)
    .set({
      agreementStatus: parsed.data.agreementStatus ?? existing.agreementStatus,
      paidAmountCents: nextPaid,
      dueAmountCents: nextDue,
      version: existing.version + 1,
      updatedByUserId: session.user.id,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(vendors.id, existing.id));

  await recordAuditEvent({
    workspaceId: session.workspace.id,
    actorUserId: session.user.id,
    actorName: session.user.name,
    entityType: "vendor",
    entityId: existing.id,
    action: "update",
    summary: `Updated vendor ${existing.name} (${parsed.data.agreementStatus ?? existing.agreementStatus})`,
    reversible: false,
  });

  return NextResponse.json({ ok: true, version: existing.version + 1 });
}
