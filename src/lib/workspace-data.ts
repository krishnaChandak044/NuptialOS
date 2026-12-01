import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  accommodationRequests,
  auditEvents,
  communicationActivities,
  events,
  guestGroups,
  guests,
  incidents,
  memberships,
  properties,
  roomAllocations,
  roomAssignmentGuests,
  roomAssignments,
  roomTypes,
  rsvps,
  scheduleItems,
  tasks,
  users,
  vendors,
} from "@/db/schema";
import { AuthSession } from "./auth";
import { buildAttentionQueue } from "./attention";
import { findPotentialDuplicates } from "./duplicates";
import { canViewFinances } from "./permissions";

/**
 * Canonical workspace data loader with strict server-side permission filtering.
 * Never returns contact details, restricted notes, or room rates to unauthorized roles.
 */
export async function getWorkspaceSnapshot(session: AuthSession) {
  const wsId = session.workspace.id;
  const perms = session.membership;

  const [
    eventRows,
    groupRows,
    guestRows,
    rsvpRows,
    propertyRows,
    roomTypeRows,
    allocationRows,
    requestRows,
    assignmentRows,
    assignmentGuestRows,
    taskRows,
    memberRows,
    auditRows,
    commRows,
    scheduleRows,
    incidentRows,
    vendorRows,
  ] = await Promise.all([
    db
      .select()
      .from(events)
      .where(and(eq(events.workspaceId, wsId), isNull(events.archivedAt)))
      .orderBy(events.startAt),
    db
      .select()
      .from(guestGroups)
      .where(
        and(eq(guestGroups.workspaceId, wsId), isNull(guestGroups.archivedAt))
      )
      .orderBy(guestGroups.name),
    db
      .select()
      .from(guests)
      .where(
        and(
          eq(guests.workspaceId, wsId),
          isNull(guests.archivedAt),
          isNull(guests.mergedIntoGuestId)
        )
      )
      .orderBy(guests.displayName),
    db.select().from(rsvps).where(eq(rsvps.workspaceId, wsId)),
    db
      .select()
      .from(properties)
      .where(
        and(eq(properties.workspaceId, wsId), isNull(properties.archivedAt))
      )
      .orderBy(properties.name),
    db.select().from(roomTypes).where(eq(roomTypes.workspaceId, wsId)),
    db
      .select()
      .from(roomAllocations)
      .where(eq(roomAllocations.workspaceId, wsId))
      .orderBy(roomAllocations.startDate),
    db
      .select()
      .from(accommodationRequests)
      .where(eq(accommodationRequests.workspaceId, wsId))
      .orderBy(accommodationRequests.checkInDate),
    db
      .select()
      .from(roomAssignments)
      .where(eq(roomAssignments.workspaceId, wsId))
      .orderBy(roomAssignments.checkInDate),
    db
      .select()
      .from(roomAssignmentGuests)
      .where(eq(roomAssignmentGuests.workspaceId, wsId)),
    db
      .select()
      .from(tasks)
      .where(and(eq(tasks.workspaceId, wsId), isNull(tasks.archivedAt)))
      .orderBy(tasks.dueDate),
    db
      .select({
        id: memberships.id,
        userId: memberships.userId,
        role: memberships.role,
        status: memberships.status,
        canViewContactDetails: memberships.canViewContactDetails,
        canViewSensitiveNotes: memberships.canViewSensitiveNotes,
        canViewRoomRates: memberships.canViewRoomRates,
        canExportData: memberships.canExportData,
        userName: users.name,
        userEmail: users.email,
      })
      .from(memberships)
      .innerJoin(users, eq(memberships.userId, users.id))
      .where(eq(memberships.workspaceId, wsId)),
    db
      .select()
      .from(auditEvents)
      .where(eq(auditEvents.workspaceId, wsId))
      .orderBy(desc(auditEvents.createdAt))
      .limit(50),
    db
      .select()
      .from(communicationActivities)
      .where(eq(communicationActivities.workspaceId, wsId))
      .orderBy(communicationActivities.dueDate),
    db
      .select()
      .from(scheduleItems)
      .where(eq(scheduleItems.workspaceId, wsId))
      .orderBy(scheduleItems.startAt),
    db
      .select()
      .from(incidents)
      .where(eq(incidents.workspaceId, wsId))
      .orderBy(desc(incidents.createdAt)),
    db
      .select()
      .from(vendors)
      .where(eq(vendors.workspaceId, wsId))
      .orderBy(vendors.name),
  ]);

  const userMap = new Map(memberRows.map((m) => [m.userId, m.userName]));
  const guestMap = new Map(guestRows.map((g) => [g.id, g]));
  const groupMap = new Map(groupRows.map((g) => [g.id, g]));
  const propMap = new Map(propertyRows.map((p) => [p.id, p]));
  const roomTypeMap = new Map(roomTypeRows.map((rt) => [rt.id, rt]));
  const allocMap = new Map(allocationRows.map((a) => [a.id, a]));

  // Redact restricted fields server-side based on permissions
  const safeGuests = guestRows.map((g) => ({
    id: g.id,
    groupId: g.groupId,
    groupName: g.groupId ? groupMap.get(g.groupId)?.name ?? null : null,
    displayName: g.displayName,
    preferredName: g.preferredName,
    phone: perms.canViewContactDetails ? g.phone : null,
    email: perms.canViewContactDetails ? g.email : null,
    preferredChannel: g.preferredChannel,
    locale: g.locale,
    side: g.side,
    arrivalDate: g.arrivalDate,
    departureDate: g.departureDate,
    accommodationNeeded: g.accommodationNeeded,
    accessibilityNeedFlag: g.accessibilityNeedFlag,
    dietaryNeedFlag: g.dietaryNeedFlag,
    restrictedNotes: perms.canViewSensitiveNotes ? g.restrictedNotes : null,
    hasRestrictedNotes: Boolean(g.restrictedNotes),
    publicNotes: g.publicNotes,
    version: g.version,
    updatedAt: g.updatedAt,
    updatedByName: g.updatedByUserId
      ? userMap.get(g.updatedByUserId) ?? null
      : null,
  }));

  const safeRoomTypes = roomTypeRows.map((rt) => ({
    ...rt,
    ratePerNightCents: perms.canViewRoomRates ? rt.ratePerNightCents : null,
  }));

  const guestsByAssignment = new Map<string, string[]>();
  for (const ag of assignmentGuestRows) {
    const list = guestsByAssignment.get(ag.assignmentId) ?? [];
    list.push(ag.guestId);
    guestsByAssignment.set(ag.assignmentId, list);
  }

  const enrichedAssignments = assignmentRows.map((a) => {
    const alloc = allocMap.get(a.allocationId);
    const prop = alloc ? propMap.get(alloc.propertyId) : undefined;
    const rt = alloc ? roomTypeMap.get(alloc.roomTypeId) : undefined;
    const guestIds = guestsByAssignment.get(a.id) ?? [];
    const guestNames = guestIds
      .map((gid) => guestMap.get(gid)?.displayName)
      .filter((n): n is string => Boolean(n));

    return {
      ...a,
      propertyId: prop?.id ?? null,
      propertyName: prop?.name ?? "Unknown property",
      bookingDeadline: prop?.bookingDeadline ?? null,
      roomTypeId: rt?.id ?? null,
      roomTypeName: rt?.name ?? "Room",
      maxOccupancy: rt?.maxOccupancy ?? 2,
      accessible: rt?.accessible ?? false,
      cotAvailable: rt?.cotAvailable ?? false,
      blockStartDate: alloc?.startDate ?? a.checkInDate,
      blockEndDate: alloc?.endDate ?? a.checkOutDate,
      allocationLabel: alloc?.label ?? "Block",
      guestIds,
      guestNames,
    };
  });

  const enrichedRequests = requestRows.map((req) => ({
    ...req,
    restrictedNotes: perms.canViewSensitiveNotes ? req.restrictedNotes : null,
    guestName: guestMap.get(req.guestId)?.displayName ?? "Unknown guest",
    groupName: req.groupId ? groupMap.get(req.groupId)?.name ?? null : null,
    preferredPropertyName: req.preferredPropertyId
      ? propMap.get(req.preferredPropertyId)?.name ?? null
      : null,
    ownerName: req.ownerUserId ? userMap.get(req.ownerUserId) ?? null : null,
  }));

  const enrichedTasks = taskRows.map((t) => ({
    ...t,
    ownerName: t.ownerUserId ? userMap.get(t.ownerUserId) ?? null : null,
    eventName: t.eventId
      ? eventRows.find((e) => e.id === t.eventId)?.name ?? null
      : null,
    guestName: t.guestId ? guestMap.get(t.guestId)?.displayName ?? null : null,
  }));

  // Compute inventory usage per allocation
  const enrichedAllocations = allocationRows.map((alloc) => {
    const prop = propMap.get(alloc.propertyId);
    const rt = roomTypeMap.get(alloc.roomTypeId);
    const activeAssigned = enrichedAssignments.filter(
      (a) =>
        a.allocationId === alloc.id &&
        (a.assignmentStatus === "draft" || a.assignmentStatus === "assigned")
    );
    const confirmedCount = activeAssigned.filter(
      (a) => a.hotelBookingStatus === "hotel_confirmed"
    ).length;
    const pendingConfirmCount = activeAssigned.filter(
      (a) => a.hotelBookingStatus !== "hotel_confirmed"
    ).length;

    return {
      ...alloc,
      propertyName: prop?.name ?? "Unknown property",
      roomTypeName: rt?.name ?? "Room",
      maxOccupancy: rt?.maxOccupancy ?? 2,
      accessible: rt?.accessible ?? false,
      cotAvailable: rt?.cotAvailable ?? false,
      ratePerNightCents: perms.canViewRoomRates
        ? rt?.ratePerNightCents ?? null
        : null,
      currency: rt?.currency ?? "USD",
      assignedCount: activeAssigned.length,
      confirmedCount,
      pendingConfirmCount,
      availableCount: Math.max(0, alloc.quantityTotal - activeAssigned.length),
    };
  });

  // Duplicate guest hints
  const duplicatePairs: Array<{
    guestAId: string;
    guestAName: string;
    guestBId: string;
    guestBName: string;
    reasons: string[];
  }> = [];
  const seenPairs = new Set<string>();
  for (const g of guestRows) {
    const matches = findPotentialDuplicates(
      { id: g.id, displayName: g.displayName, phone: g.phone, email: g.email },
      guestRows
    );
    for (const m of matches) {
      const pairKey = [g.id, m.guestId].sort().join(":");
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);
      duplicatePairs.push({
        guestAId: g.id,
        guestAName: g.displayName,
        guestBId: m.guestId,
        guestBName: m.displayName,
        reasons: m.reasons,
      });
    }
  }

  const showFinances = canViewFinances(perms.role, perms.canViewRoomRates);

  const enrichedComms = commRows.map((c) => ({
    ...c,
    guestName: c.guestId ? guestMap.get(c.guestId)?.displayName ?? null : null,
    guestPhone:
      perms.canViewContactDetails && c.guestId
        ? guestMap.get(c.guestId)?.phone ?? null
        : null,
    guestEmail:
      perms.canViewContactDetails && c.guestId
        ? guestMap.get(c.guestId)?.email ?? null
        : null,
    eventName: c.eventId
      ? eventRows.find((e) => e.id === c.eventId)?.name ?? null
      : null,
    ownerName: c.ownerUserId ? userMap.get(c.ownerUserId) ?? null : null,
  }));

  const enrichedSchedule = scheduleRows.map((s) => ({
    ...s,
    eventName:
      eventRows.find((e) => e.id === s.eventId)?.name ?? "Wedding event",
    eventTimezone:
      eventRows.find((e) => e.id === s.eventId)?.timezone ??
      session.workspace.timezone,
    ownerName: s.ownerUserId ? userMap.get(s.ownerUserId) ?? null : null,
  }));

  const enrichedIncidents = incidentRows.map((i) => ({
    ...i,
    eventName: i.eventId
      ? eventRows.find((e) => e.id === i.eventId)?.name ?? null
      : null,
    guestName: i.guestId ? guestMap.get(i.guestId)?.displayName ?? null : null,
    ownerName: i.ownerUserId ? userMap.get(i.ownerUserId) ?? null : null,
  }));

  const safeVendors = vendorRows.map((v) => ({
    ...v,
    contactPhone: perms.canViewContactDetails ? v.contactPhone : null,
    contactEmail: perms.canViewContactDetails ? v.contactEmail : null,
    plannedAmountCents: showFinances ? v.plannedAmountCents : null,
    dueAmountCents: showFinances ? v.dueAmountCents : null,
    paidAmountCents: showFinances ? v.paidAmountCents : null,
  }));

  const attention = buildAttentionQueue({
    workspaceTimezone: session.workspace.timezone,
    requests: enrichedRequests,
    assignments: enrichedAssignments,
    tasks: enrichedTasks,
    incidents: enrichedIncidents,
    communications: enrichedComms,
  });

  return {
    syncedAt: new Date().toISOString(),
    workspace: session.workspace,
    currentUser: session.user,
    membership: session.membership,
    canViewFinances: showFinances,
    events: eventRows,
    groups: groupRows,
    guests: safeGuests,
    rsvps: rsvpRows,
    properties: propertyRows.map((p) => ({
      ...p,
      contactPhone: perms.canViewContactDetails ? p.contactPhone : null,
      contactEmail: perms.canViewContactDetails ? p.contactEmail : null,
    })),
    roomTypes: safeRoomTypes,
    allocations: enrichedAllocations,
    requests: enrichedRequests,
    assignments: enrichedAssignments,
    tasks: enrichedTasks,
    communications: enrichedComms,
    scheduleItems: enrichedSchedule,
    incidents: enrichedIncidents,
    vendors: safeVendors,
    members: memberRows.map((m) => ({
      ...m,
      userEmail: perms.role === "planning_lead" ? m.userEmail : null,
    })),
    auditEvents: auditRows,
    duplicatePairs,
    attention,
  };
}

export type WorkspaceSnapshot = Awaited<ReturnType<typeof getWorkspaceSnapshot>>;
