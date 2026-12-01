import { todayIsoDate } from "./dates";

export interface AttentionItem {
  id: string;
  severity: "urgent" | "warning" | "info";
  category:
    | "unassigned_guest"
    | "pending_confirmation"
    | "reconfirmation_needed"
    | "over_capacity"
    | "date_mismatch"
    | "overdue_task"
    | "unassigned_task"
    | "blocked_task"
    | "deadline_soon"
    | "open_incident"
    | "follow_up_due";
  title: string;
  detail: string;
  ownerName: string;
  dueDate?: string | null;
  href: string;
  actionLabel: string;
}

export function buildAttentionQueue(input: {
  workspaceTimezone: string;
  requests: Array<{
    id: string;
    guestId: string;
    guestName: string;
    checkInDate: string;
    checkOutDate: string;
    partySize: number;
    status: string;
    ownerName: string | null;
  }>;
  assignments: Array<{
    id: string;
    label: string;
    propertyName: string;
    roomTypeName: string;
    maxOccupancy: number;
    partySize: number;
    checkInDate: string;
    checkOutDate: string;
    blockStartDate: string;
    blockEndDate: string;
    assignmentStatus: string;
    hotelBookingStatus: string;
    needsReconfirmation: boolean;
    bookingDeadline: string | null;
    guestNames: string[];
  }>;
  tasks: Array<{
    id: string;
    title: string;
    status: string;
    priority: string;
    dueDate: string | null;
    ownerName: string | null;
  }>;
  incidents?: Array<{
    id: string;
    title: string;
    severity: string;
    status: string;
    ownerName: string | null;
    nextUpdateAt: string | null;
  }>;
  communications?: Array<{
    id: string;
    purpose: string;
    guestName: string | null;
    status: string;
    dueDate: string | null;
    ownerName: string | null;
  }>;
}): AttentionItem[] {
  const today = todayIsoDate(input.workspaceTimezone);
  const items: AttentionItem[] = [];

  for (const req of input.requests) {
    if (
      req.status === "needs_review" ||
      req.status === "options_proposed" ||
      req.status === "accepted"
    ) {
      const daysUntil =
        (Date.parse(req.checkInDate) - Date.parse(today)) / 86_400_000;
      items.push({
        id: `req-${req.id}`,
        severity: daysUntil <= 7 ? "urgent" : "warning",
        category: "unassigned_guest",
        title: `${req.guestName} needs room assignment`,
        detail: `Party of ${req.partySize} arriving ${req.checkInDate} (${req.status.replace("_", " ")}).`,
        ownerName: req.ownerName || "Unassigned coordinator",
        dueDate: req.checkInDate,
        href: `/rooms?assignRequest=${req.id}`,
        actionLabel: "Assign room",
      });
    }
  }

  for (const a of input.assignments) {
    if (a.assignmentStatus === "released" || a.assignmentStatus === "cancelled") {
      continue;
    }

    if (a.needsReconfirmation) {
      items.push({
        id: `reconfirm-${a.id}`,
        severity: "urgent",
        category: "reconfirmation_needed",
        title: `Re-confirmation needed: ${a.guestNames.join(", ") || a.label}`,
        detail: `Stay dates or guests changed after hotel submission at ${a.propertyName}.`,
        ownerName: "Accommodation coordinator",
        dueDate: a.checkInDate,
        href: `/rooms?assignment=${a.id}`,
        actionLabel: "Review & confirm",
      });
    }

    if (
      a.assignmentStatus === "assigned" &&
      (a.hotelBookingStatus === "not_submitted" ||
        a.hotelBookingStatus === "submitted" ||
        a.hotelBookingStatus === "unknown")
    ) {
      const pastDeadline = Boolean(
        a.bookingDeadline && a.bookingDeadline <= today
      );
      items.push({
        id: `confirm-${a.id}`,
        severity: pastDeadline ? "urgent" : "warning",
        category: "pending_confirmation",
        title: `Hotel confirmation pending: ${a.guestNames.join(", ") || a.label}`,
        detail: `${a.propertyName} (${a.roomTypeName}) · Status: ${a.hotelBookingStatus.replaceAll("_", " ")}.`,
        ownerName: "Accommodation coordinator",
        dueDate: a.bookingDeadline || a.checkInDate,
        href: `/rooms?assignment=${a.id}`,
        actionLabel: "Record confirmation",
      });
    }

    if (a.partySize > a.maxOccupancy) {
      items.push({
        id: `cap-${a.id}`,
        severity: "urgent",
        category: "over_capacity",
        title: `Over-capacity assignment: ${a.label}`,
        detail: `${a.partySize} guests assigned to ${a.roomTypeName} (max ${a.maxOccupancy}).`,
        ownerName: "Accommodation coordinator",
        dueDate: a.checkInDate,
        href: `/rooms?assignment=${a.id}`,
        actionLabel: "Resolve capacity",
      });
    }

    if (a.checkInDate < a.blockStartDate || a.checkOutDate > a.blockEndDate) {
      items.push({
        id: `date-${a.id}`,
        severity: "warning",
        category: "date_mismatch",
        title: `Out-of-block dates: ${a.guestNames.join(", ") || a.label}`,
        detail: `Stay ${a.checkInDate}–${a.checkOutDate} falls outside block ${a.blockStartDate}–${a.blockEndDate}.`,
        ownerName: "Accommodation coordinator",
        dueDate: a.checkInDate,
        href: `/rooms?assignment=${a.id}`,
        actionLabel: "Adjust dates",
      });
    }
  }

  for (const t of input.tasks) {
    if (t.status === "done" || t.status === "cancelled") continue;

    if (t.status === "blocked") {
      items.push({
        id: `task-blk-${t.id}`,
        severity: "urgent",
        category: "blocked_task",
        title: `Blocked task: ${t.title}`,
        detail: "Task is marked blocked and needs unblocking.",
        ownerName: t.ownerName || "Unassigned",
        dueDate: t.dueDate,
        href: `/plan?task=${t.id}`,
        actionLabel: "Open task",
      });
    } else if (t.dueDate && t.dueDate < today) {
      items.push({
        id: `task-due-${t.id}`,
        severity: "urgent",
        category: "overdue_task",
        title: `Overdue task: ${t.title}`,
        detail: `Was due ${t.dueDate}.`,
        ownerName: t.ownerName || "Unassigned",
        dueDate: t.dueDate,
        href: `/plan?task=${t.id}`,
        actionLabel: "Update task",
      });
    } else if (!t.ownerName) {
      items.push({
        id: `task-own-${t.id}`,
        severity: "warning",
        category: "unassigned_task",
        title: `Unassigned task: ${t.title}`,
        detail: "Critical coordination work needs a clear owner.",
        ownerName: "No owner",
        dueDate: t.dueDate,
        href: `/plan?task=${t.id}`,
        actionLabel: "Assign owner",
      });
    }
  }

  for (const inc of input.incidents ?? []) {
    if (inc.status === "resolved") continue;
    items.push({
      id: `inc-${inc.id}`,
      severity:
        inc.severity === "critical" || inc.severity === "high"
          ? "urgent"
          : "warning",
      category: "open_incident",
      title: `Open issue (${inc.severity}): ${inc.title}`,
      detail: "Event-day escalation requires active follow-through.",
      ownerName: inc.ownerName || "Unassigned",
      dueDate: inc.nextUpdateAt,
      href: "/more#incidents",
      actionLabel: "Resolve issue",
    });
  }

  for (const c of input.communications ?? []) {
    if (
      c.status === "follow_up_due" ||
      c.status === "delivery_failed" ||
      (c.status === "ready" && c.dueDate && c.dueDate <= today)
    ) {
      items.push({
        id: `comm-${c.id}`,
        severity: c.status === "delivery_failed" ? "urgent" : "warning",
        category: "follow_up_due",
        title: `${c.guestName ? `${c.guestName}: ` : ""}${c.purpose}`,
        detail: `Status: ${c.status.replaceAll("_", " ")}.`,
        ownerName: c.ownerName || "Unassigned",
        dueDate: c.dueDate,
        href: "/messages",
        actionLabel: "Open queue",
      });
    }
  }

  const weight = { urgent: 0, warning: 1, info: 2 };
  return items.sort((a, b) => {
    const s = weight[a.severity] - weight[b.severity];
    if (s !== 0) return s;
    return (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31");
  });
}
