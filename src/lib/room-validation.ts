import {
  enumerateStayNights,
  isValidIsoDate,
  stayDatesOverlap,
} from "./dates";

export interface ValidationIssue {
  code:
    | "INVALID_DATES"
    | "BLOCK_CAPACITY_EXCEEDED"
    | "ALLOCATION_CLOSED"
    | "OVER_OCCUPANCY"
    | "OUT_OF_BLOCK_DATES"
    | "DUPLICATE_GUEST_STAY"
    | "ACCESSIBILITY_MISMATCH"
    | "COT_MISMATCH";
  severity: "hard" | "overrideable";
  message: string;
}

export interface RoomValidationInput {
  checkInDate: string;
  checkOutDate: string;
  partySize: number;
  guestIds: string[];
  overrideReason?: string | null;
  allocation: {
    id: string;
    label: string;
    quantityTotal: number;
    startDate: string;
    endDate: string;
    status: "active" | "released" | "closed";
  };
  roomType: {
    name: string;
    maxOccupancy: number;
    accessible: boolean;
    cotAvailable: boolean;
  };
  request?: {
    accessibleRequired: boolean;
    cotRequired: boolean;
  } | null;
  existingAllocationAssignments: Array<{
    id: string;
    checkInDate: string;
    checkOutDate: string;
    assignmentStatus: string;
  }>;
  overlappingGuestAssignments: Array<{
    assignmentId: string;
    guestId: string;
    guestName: string;
    checkInDate: string;
    checkOutDate: string;
    label: string;
  }>;
  excludeAssignmentId?: string;
}

export interface RoomValidationResult {
  valid: boolean;
  hardErrors: ValidationIssue[];
  warnings: ValidationIssue[];
  requiresOverride: boolean;
}

export function validateRoomAssignment(
  input: RoomValidationInput
): RoomValidationResult {
  const hardErrors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  if (
    !isValidIsoDate(input.checkInDate) ||
    !isValidIsoDate(input.checkOutDate) ||
    input.checkInDate >= input.checkOutDate
  ) {
    hardErrors.push({
      code: "INVALID_DATES",
      severity: "hard",
      message: "Check-out date must be after check-in date.",
    });
    return {
      valid: false,
      hardErrors,
      warnings,
      requiresOverride: false,
    };
  }

  if (input.allocation.status !== "active") {
    hardErrors.push({
      code: "ALLOCATION_CLOSED",
      severity: "hard",
      message: `Room block "${input.allocation.label}" is ${input.allocation.status} and cannot accept assignments.`,
    });
  }

  // Night-by-night block inventory check across [checkIn, checkOut)
  const requestedNights = enumerateStayNights(
    input.checkInDate,
    input.checkOutDate
  );
  const activeExisting = input.existingAllocationAssignments.filter(
    (a) =>
      a.id !== input.excludeAssignmentId &&
      (a.assignmentStatus === "draft" || a.assignmentStatus === "assigned")
  );

  let peakUsed = 0;
  let peakNight = "";
  for (const night of requestedNights) {
    const usedOnNight = activeExisting.filter(
      (a) => a.checkInDate <= night && night < a.checkOutDate
    ).length;
    if (usedOnNight + 1 > peakUsed) {
      peakUsed = usedOnNight + 1;
      peakNight = night;
    }
  }

  if (peakUsed > input.allocation.quantityTotal) {
    hardErrors.push({
      code: "BLOCK_CAPACITY_EXCEEDED",
      severity: "hard",
      message: `No rooms remain in "${input.allocation.label}" on ${peakNight} (${input.allocation.quantityTotal} total in block).`,
    });
  }

  // Overrideable policy checks
  if (
    input.checkInDate < input.allocation.startDate ||
    input.checkOutDate > input.allocation.endDate
  ) {
    warnings.push({
      code: "OUT_OF_BLOCK_DATES",
      severity: "overrideable",
      message: `Stay (${input.checkInDate} to ${input.checkOutDate}) extends outside block dates (${input.allocation.startDate} to ${input.allocation.endDate}).`,
    });
  }

  if (input.partySize > input.roomType.maxOccupancy) {
    warnings.push({
      code: "OVER_OCCUPANCY",
      severity: "overrideable",
      message: `Party size (${input.partySize}) exceeds ${input.roomType.name} max occupancy (${input.roomType.maxOccupancy}).`,
    });
  }

  for (const overlap of input.overlappingGuestAssignments) {
    if (
      overlap.assignmentId !== input.excludeAssignmentId &&
      stayDatesOverlap(
        input.checkInDate,
        input.checkOutDate,
        overlap.checkInDate,
        overlap.checkOutDate
      )
    ) {
      warnings.push({
        code: "DUPLICATE_GUEST_STAY",
        severity: "overrideable",
        message: `${overlap.guestName} already has an active room assignment (${overlap.label}, ${overlap.checkInDate} to ${overlap.checkOutDate}).`,
      });
    }
  }

  if (input.request?.accessibleRequired && !input.roomType.accessible) {
    warnings.push({
      code: "ACCESSIBILITY_MISMATCH",
      severity: "overrideable",
      message: `Guest requested an accessible room, but "${input.roomType.name}" is not marked accessible.`,
    });
  }

  if (input.request?.cotRequired && !input.roomType.cotAvailable) {
    warnings.push({
      code: "COT_MISMATCH",
      severity: "overrideable",
      message: `Guest requested a cot/extra bed, but "${input.roomType.name}" does not have cots marked available.`,
    });
  }

  const requiresOverride = warnings.length > 0;
  const hasOverrideReason = Boolean(
    input.overrideReason && input.overrideReason.trim().length >= 3
  );

  return {
    valid:
      hardErrors.length === 0 && (!requiresOverride || hasOverrideReason),
    hardErrors,
    warnings,
    requiresOverride,
  };
}
