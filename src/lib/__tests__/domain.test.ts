import { describe, expect, it } from "vitest";
import { stayDatesOverlap, enumerateStayNights, stayNights } from "../dates";
import { validateRoomAssignment } from "../room-validation";
import { findPotentialDuplicates } from "../duplicates";
import { buildAttentionQueue } from "../attention";
import { redactSnapshot } from "../audit";

describe("Date-only stay utilities", () => {
  it("treats check-out and check-in on the same day as non-overlapping", () => {
    expect(
      stayDatesOverlap("2026-12-10", "2026-12-12", "2026-12-12", "2026-12-14")
    ).toBe(false);
    expect(
      stayDatesOverlap("2026-12-10", "2026-12-12", "2026-12-11", "2026-12-13")
    ).toBe(true);
  });

  it("enumerates nights accurately across [checkIn, checkOut)", () => {
    expect(stayNights("2026-12-10", "2026-12-13")).toBe(3);
    expect(enumerateStayNights("2026-12-10", "2026-12-13")).toEqual([
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
    ]);
  });
});

describe("Room assignment validation", () => {
  const baseInput = {
    checkInDate: "2026-12-10",
    checkOutDate: "2026-12-12",
    partySize: 2,
    guestIds: ["g-1"],
    allocation: {
      id: "alloc-1",
      label: "Taj Main Block",
      quantityTotal: 1,
      startDate: "2026-12-10",
      endDate: "2026-12-14",
      status: "active" as const,
    },
    roomType: {
      name: "Deluxe King",
      maxOccupancy: 2,
      accessible: false,
      cotAvailable: true,
    },
    request: {
      accessibleRequired: false,
      cotRequired: false,
    },
    existingAllocationAssignments: [],
    overlappingGuestAssignments: [],
  };

  it("allows valid assignment within block dates and capacity", () => {
    const res = validateRoomAssignment(baseInput);
    expect(res.valid).toBe(true);
    expect(res.hardErrors).toHaveLength(0);
    expect(res.warnings).toHaveLength(0);
  });

  it("hard-blocks when block capacity is exhausted on overlapping nights", () => {
    const res = validateRoomAssignment({
      ...baseInput,
      existingAllocationAssignments: [
        {
          id: "asg-existing",
          checkInDate: "2026-12-11",
          checkOutDate: "2026-12-13",
          assignmentStatus: "assigned",
        },
      ],
    });
    expect(res.valid).toBe(false);
    expect(res.hardErrors.map((e) => e.code)).toContain(
      "BLOCK_CAPACITY_EXCEEDED"
    );
  });

  it("allows back-to-back stays on the same 1-room block without conflict", () => {
    const res = validateRoomAssignment({
      ...baseInput,
      checkInDate: "2026-12-12",
      checkOutDate: "2026-12-14",
      existingAllocationAssignments: [
        {
          id: "asg-earlier",
          checkInDate: "2026-12-10",
          checkOutDate: "2026-12-12",
          assignmentStatus: "assigned",
        },
      ],
    });
    expect(res.valid).toBe(true);
  });

  it("requires an override reason for over-occupancy, duplicate stay, or accessibility mismatch", () => {
    const blocked = validateRoomAssignment({
      ...baseInput,
      partySize: 3,
      request: { accessibleRequired: true, cotRequired: false },
      overlappingGuestAssignments: [
        {
          assignmentId: "asg-other",
          guestId: "g-1",
          guestName: "Sunita Bhatia",
          checkInDate: "2026-12-10",
          checkOutDate: "2026-12-12",
          label: "Room 101",
        },
      ],
    });
    expect(blocked.valid).toBe(false);
    expect(blocked.requiresOverride).toBe(true);
    expect(blocked.warnings.map((w) => w.code)).toEqual(
      expect.arrayContaining([
        "OVER_OCCUPANCY",
        "DUPLICATE_GUEST_STAY",
        "ACCESSIBILITY_MISMATCH",
      ])
    );

    const overridden = validateRoomAssignment({
      ...baseInput,
      partySize: 3,
      overrideReason: "Rollaway bed approved by hotel",
    });
    expect(overridden.valid).toBe(true);
    expect(overridden.requiresOverride).toBe(true);
  });
});

describe("Duplicate guest detection & audit redaction", () => {
  it("flags normalized phone and name duplicates", () => {
    const matches = findPotentialDuplicates(
      { displayName: "Tara Sen", phone: "9830061234", email: null },
      [
        {
          id: "g-1",
          displayName: "Tara Sen",
          phone: "+91 98300 61234",
          email: "tara@example.com",
        },
      ]
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].reasons).toEqual(
      expect.arrayContaining(["Exact name match", "Matching phone number"])
    );
  });

  it("redacts sensitive fields from audit snapshots", () => {
    const json = redactSnapshot({
      displayName: "Maya Desai",
      phone: "+44 7700 900123",
      restrictedNotes: "Tree-nut allergy",
    });
    const parsed = JSON.parse(json || "{}");
    expect(parsed.displayName).toBe("Maya Desai");
    expect(parsed.phone).toBe("[redacted]");
    expect(parsed.restrictedNotes).toBe("[redacted]");
  });
});

describe("Needs attention queue", () => {
  it("surfaces unassigned requests, pending confirmations, and overdue tasks", () => {
    const items = buildAttentionQueue({
      workspaceTimezone: "UTC",
      requests: [
        {
          id: "r1",
          guestId: "g1",
          guestName: "Kavita Nair",
          checkInDate: "2026-12-03",
          checkOutDate: "2026-12-05",
          partySize: 1,
          status: "needs_review",
          ownerName: "Vikram",
        },
      ],
      assignments: [
        {
          id: "a1",
          label: "Suite 102",
          propertyName: "Aravalli",
          roomTypeName: "Suite",
          maxOccupancy: 2,
          partySize: 2,
          checkInDate: "2026-12-09",
          checkOutDate: "2026-12-13",
          blockStartDate: "2026-12-09",
          blockEndDate: "2026-12-14",
          assignmentStatus: "assigned",
          hotelBookingStatus: "submitted",
          needsReconfirmation: true,
          bookingDeadline: "2026-12-01",
          guestNames: ["Maya Desai"],
        },
      ],
      tasks: [
        {
          id: "t1",
          title: "Call hotel",
          status: "blocked",
          priority: "high",
          dueDate: "2026-12-01",
          ownerName: null,
        },
      ],
    });
    expect(items.map((i) => i.category)).toEqual(
      expect.arrayContaining([
        "unassigned_guest",
        "reconfirmation_needed",
        "pending_confirmation",
        "blocked_task",
      ])
    );
  });
});
