import { describe, expect, it } from "vitest";
import { getWorkspaceSnapshot } from "../workspace-data";
import type { AuthSession } from "../auth";
import { ROLE_DEFAULTS } from "../permissions";

describe("Seeded workspace snapshot & permission redaction", () => {
  const baseWorkspace = {
    id: "ws-meera-rohan-2026",
    name: "Meera & Rohan Wedding",
    slug: "meera-rohan-2026",
    timezone: "Asia/Kolkata",
    weddingDate: "2026-12-12",
  };

  it("redacts contact details, restricted notes, and room rates for Viewer role", async () => {
    const viewerSession: AuthSession = {
      sessionId: "sess-test-viewer",
      user: { id: "usr-raj", email: "viewer@nuptialos.app", name: "Raj Malhotra" },
      workspace: baseWorkspace,
      membership: {
        id: "mem-viewer",
        role: "viewer",
        status: "active",
        ...ROLE_DEFAULTS.viewer,
      },
    };

    const snap = await getWorkspaceSnapshot(viewerSession);
    expect(snap.guests.length).toBeGreaterThanOrEqual(7);
    expect(snap.guests.every((g) => g.phone === null)).toBe(true);
    expect(snap.guests.every((g) => g.email === null)).toBe(true);
    expect(snap.guests.every((g) => g.restrictedNotes === null)).toBe(true);
    expect(snap.allocations.every((a) => a.ratePerNightCents === null)).toBe(true);
    expect(snap.vendors.every((v) => v.plannedAmountCents === null)).toBe(true);
    expect(snap.members.every((m) => m.userEmail === null)).toBe(true);
  });

  it("includes contacts, restricted notes, rates, finances, and duplicate detection for Planning Lead", async () => {
    const leadSession: AuthSession = {
      sessionId: "sess-test-lead",
      user: { id: "usr-ananya", email: "lead@nuptialos.app", name: "Ananya Sharma" },
      workspace: baseWorkspace,
      membership: {
        id: "mem-lead",
        role: "planning_lead",
        status: "active",
        ...ROLE_DEFAULTS.planning_lead,
      },
    };

    const snap = await getWorkspaceSnapshot(leadSession);
    const sunita = snap.guests.find((g) => g.displayName === "Sunita Bhatia");
    expect(sunita?.phone).toBeTruthy();
    expect(sunita?.restrictedNotes).toContain("elevator");
    expect(snap.allocations.some((a) => a.ratePerNightCents !== null)).toBe(true);
    expect(snap.vendors.some((v) => v.plannedAmountCents !== null)).toBe(true);
    expect(snap.communications.length).toBeGreaterThanOrEqual(1);
    expect(snap.scheduleItems.length).toBeGreaterThanOrEqual(1);
    expect(snap.incidents.length).toBeGreaterThanOrEqual(1);
    expect(snap.duplicatePairs.length).toBeGreaterThanOrEqual(1);
    expect(snap.attention.length).toBeGreaterThanOrEqual(3);
  });
});
