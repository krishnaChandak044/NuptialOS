export type WorkspaceRole =
  | "planning_lead"
  | "family_coordinator"
  | "accommodation_coordinator"
  | "guest_helper"
  | "day_of_coordinator"
  | "viewer";

export interface PermissionContext {
  role: WorkspaceRole;
  canViewContactDetails: boolean;
  canViewSensitiveNotes: boolean;
  canViewRoomRates: boolean;
  canExportData: boolean;
}

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  planning_lead: "Planning lead",
  family_coordinator: "Family coordinator",
  accommodation_coordinator: "Accommodation coordinator",
  guest_helper: "Guest-facing helper",
  day_of_coordinator: "Day-of coordinator",
  viewer: "Viewer",
};

export const ROLE_DEFAULTS: Record<
  WorkspaceRole,
  Omit<PermissionContext, "role">
> = {
  planning_lead: {
    canViewContactDetails: true,
    canViewSensitiveNotes: true,
    canViewRoomRates: true,
    canExportData: true,
  },
  family_coordinator: {
    canViewContactDetails: true,
    canViewSensitiveNotes: false,
    canViewRoomRates: false,
    canExportData: true,
  },
  accommodation_coordinator: {
    canViewContactDetails: true,
    canViewSensitiveNotes: true,
    canViewRoomRates: true,
    canExportData: true,
  },
  guest_helper: {
    canViewContactDetails: true,
    canViewSensitiveNotes: false,
    canViewRoomRates: false,
    canExportData: false,
  },
  day_of_coordinator: {
    canViewContactDetails: true,
    canViewSensitiveNotes: false,
    canViewRoomRates: false,
    canExportData: true,
  },
  viewer: {
    canViewContactDetails: false,
    canViewSensitiveNotes: false,
    canViewRoomRates: false,
    canExportData: false,
  },
};

export function canEditGuests(role: WorkspaceRole): boolean {
  return role !== "viewer";
}

export function canEditEvents(role: WorkspaceRole): boolean {
  return (
    role === "planning_lead" ||
    role === "family_coordinator" ||
    role === "day_of_coordinator"
  );
}

export function canEditTasks(role: WorkspaceRole): boolean {
  return role !== "viewer";
}

export function canEditRooms(role: WorkspaceRole): boolean {
  return (
    role === "planning_lead" ||
    role === "accommodation_coordinator" ||
    role === "day_of_coordinator"
  );
}

export function canManageMembers(role: WorkspaceRole): boolean {
  return role === "planning_lead";
}

export function canUndoAudit(role: WorkspaceRole): boolean {
  return (
    role === "planning_lead" ||
    role === "accommodation_coordinator" ||
    role === "family_coordinator"
  );
}

export function canEditComms(role: WorkspaceRole): boolean {
  return role !== "viewer";
}

export function canEditIncidents(role: WorkspaceRole): boolean {
  return role !== "viewer";
}

export function canEditVendors(role: WorkspaceRole): boolean {
  return role === "planning_lead" || role === "family_coordinator";
}

export function canViewFinances(role: WorkspaceRole, canViewRoomRates: boolean): boolean {
  return role === "planning_lead" || canViewRoomRates;
}

