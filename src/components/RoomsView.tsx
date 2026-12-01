"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BedDouble,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  FileCheck2,
  Plus,
  Search,
} from "lucide-react";
import type { WorkspaceSnapshot } from "@/lib/workspace-data";
import { canEditRooms } from "@/lib/permissions";
import { formatShortDateRange } from "@/lib/dates";
import { validateRoomAssignment } from "@/lib/room-validation";
import { ModalDialog } from "./ModalDialog";
import {
  StatusBadge,
  assignmentStatusBadge,
  hotelStatusBadge,
} from "./StatusBadge";

type TabKey = "assignments" | "requests" | "inventory" | "handoff";

export function RoomsView({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialRequestId = searchParams.get("assignRequest");

  const [tab, setTab] = useState<TabKey>(
    initialRequestId ? "requests" : "assignments"
  );
  const [arrivalQuery, setArrivalQuery] = useState("");
  const [copiedHandoff, setCopiedHandoff] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "ok" | "err";
    text: string;
  } | null>(null);

  const [assignModalOpen, setAssignModalOpen] = useState(
    Boolean(initialRequestId)
  );
  const initialReq = snapshot.requests.find((r) => r.id === initialRequestId);
  const [assignForm, setAssignForm] = useState({
    requestId: initialReq?.id || "",
    allocationId: snapshot.allocations[0]?.id || "",
    guestIds: initialReq ? [initialReq.guestId] : ([] as string[]),
    label: initialReq ? `Room · ${initialReq.guestName}` : "",
    checkInDate: initialReq?.checkInDate || "2026-12-10",
    checkOutDate: initialReq?.checkOutDate || "2026-12-13",
    partySize: initialReq?.partySize || 1,
    overrideReason: "",
    notes: "",
  });

  const [confirmModalAssignment, setConfirmModalAssignment] = useState<
    WorkspaceSnapshot["assignments"][number] | null
  >(null);
  const [confirmForm, setConfirmForm] = useState({
    hotelBookingStatus: "hotel_confirmed" as
      | "not_submitted"
      | "submitted"
      | "hotel_confirmed"
      | "hotel_declined"
      | "changed"
      | "unknown",
    confirmationReference: "",
    confirmationSource: "",
    checkInDate: "",
    checkOutDate: "",
    partySize: 1,
    stayProgress: "expected" as
      | "expected"
      | "checked_in"
      | "checked_out"
      | "no_show",
    version: 1,
  });

  const [blockModalOpen, setBlockModalOpen] = useState(false);
  const [blockForm, setBlockForm] = useState({
    mode:
      snapshot.properties.length > 0
        ? ("block_only" as "block_only" | "property_with_block")
        : ("property_with_block" as "block_only" | "property_with_block"),
    propertyId: snapshot.properties[0]?.id || "",
    propertyName: "",
    roomTypeName: "Standard King",
    maxOccupancy: 2,
    accessible: false,
    cotAvailable: true,
    blockLabel: "",
    quantityTotal: 4,
    startDate: "2026-12-10",
    endDate: "2026-12-13",
  });

  const canEdit = canEditRooms(snapshot.membership.role);
  const canViewRates = snapshot.membership.canViewRoomRates;

  const openRequests = snapshot.requests.filter(
    (r) =>
      r.status === "needs_review" ||
      r.status === "options_proposed" ||
      r.status === "accepted"
  );

  const activeAssignments = snapshot.assignments.filter(
    (a) => a.assignmentStatus !== "released" && a.assignmentStatus !== "cancelled"
  );

  const filteredArrivals = useMemo(() => {
    const q = arrivalQuery.trim().toLowerCase();
    return [...activeAssignments]
      .sort((a, b) => a.checkInDate.localeCompare(b.checkInDate))
      .filter((a) => {
        if (!q) return true;
        return (
          a.label.toLowerCase().includes(q) ||
          a.propertyName.toLowerCase().includes(q) ||
          a.guestNames.some((n) => n.toLowerCase().includes(q))
        );
      });
  }, [activeAssignments, arrivalQuery]);

  const liveValidation = useMemo(() => {
    const alloc = snapshot.allocations.find(
      (a) => a.id === assignForm.allocationId
    );
    if (!alloc) return null;
    const req = snapshot.requests.find((r) => r.id === assignForm.requestId);
    const existingForAlloc = snapshot.assignments.filter(
      (a) => a.allocationId === alloc.id
    );
    const guestOverlaps = snapshot.assignments
      .filter(
        (a) =>
          a.assignmentStatus === "draft" || a.assignmentStatus === "assigned"
      )
      .flatMap((a) =>
        a.guestIds
          .filter((gid) => assignForm.guestIds.includes(gid))
          .map((gid) => ({
            assignmentId: a.id,
            guestId: gid,
            guestName:
              snapshot.guests.find((g) => g.id === gid)?.displayName || "Guest",
            checkInDate: a.checkInDate,
            checkOutDate: a.checkOutDate,
            label: a.label,
          }))
      );

    return validateRoomAssignment({
      checkInDate: assignForm.checkInDate,
      checkOutDate: assignForm.checkOutDate,
      partySize: assignForm.partySize,
      guestIds: assignForm.guestIds,
      overrideReason: assignForm.overrideReason,
      allocation: {
        id: alloc.id,
        label: alloc.label,
        quantityTotal: alloc.quantityTotal,
        startDate: alloc.startDate,
        endDate: alloc.endDate,
        status: alloc.status,
      },
      roomType: {
        name: alloc.roomTypeName,
        maxOccupancy: alloc.maxOccupancy,
        accessible: alloc.accessible,
        cotAvailable: alloc.cotAvailable,
      },
      request: req
        ? {
            accessibleRequired: req.accessibleRequired,
            cotRequired: req.cotRequired,
          }
        : null,
      existingAllocationAssignments: existingForAlloc,
      overlappingGuestAssignments: guestOverlaps,
    });
  }, [assignForm, snapshot]);

  const startAssignFromRequest = (
    req: WorkspaceSnapshot["requests"][number]
  ) => {
    const preferredAlloc =
      snapshot.allocations.find(
        (a) =>
          a.propertyId === req.preferredPropertyId && a.availableCount > 0
      ) ||
      snapshot.allocations.find((a) => a.availableCount > 0) ||
      snapshot.allocations[0];

    setAssignForm({
      requestId: req.id,
      allocationId: preferredAlloc?.id || "",
      guestIds: [req.guestId],
      label: `Room · ${req.groupName || req.guestName}`,
      checkInDate: req.checkInDate,
      checkOutDate: req.checkOutDate,
      partySize: req.partySize,
      overrideReason: "",
      notes: "",
    });
    setFeedback(null);
    setAssignModalOpen(true);
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/room-assignments", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        ...assignForm,
        requestId: assignForm.requestId || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback({
        tone: "err",
        text: data.error || "Could not assign room.",
      });
      return;
    }
    setAssignModalOpen(false);
    setFeedback({
      tone: "ok",
      text: "Room assigned internally. Record hotel confirmation ref once confirmed.",
    });
    router.refresh();
  };

  const openConfirmModal = (a: WorkspaceSnapshot["assignments"][number]) => {
    setConfirmModalAssignment(a);
    setConfirmForm({
      hotelBookingStatus:
        a.hotelBookingStatus === "not_submitted"
          ? "hotel_confirmed"
          : a.hotelBookingStatus,
      confirmationReference: a.confirmationReference || "",
      confirmationSource: a.confirmationSource || "",
      checkInDate: a.checkInDate,
      checkOutDate: a.checkOutDate,
      partySize: a.partySize,
      stayProgress: a.stayProgress,
      version: a.version,
    });
  };

  const handleUpdateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmModalAssignment) return;
    const res = await fetch(
      `/api/room-assignments/${confirmModalAssignment.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(confirmForm),
      }
    );
    const d = await res.json();
    if (!res.ok) {
      setFeedback({ tone: "err", text: d.error || "Update failed." });
      return;
    }
    setConfirmModalAssignment(null);
    setFeedback({ tone: "ok", text: "Room booking updated." });
    router.refresh();
  };

  const handleReleaseAssignment = async (
    a: WorkspaceSnapshot["assignments"][number]
  ) => {
    if (!window.confirm(`Release "${a.label}" back to block inventory?`)) {
      return;
    }
    const res = await fetch(`/api/room-assignments/${a.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        version: a.version,
        assignmentStatus: "released",
      }),
    });
    if (res.ok) {
      setFeedback({
        tone: "ok",
        text: `Released "${a.label}".`,
      });
      router.refresh();
    }
  };

  const handleQuickStayProgress = async (
    a: WorkspaceSnapshot["assignments"][number],
    stayProgress: "checked_in" | "checked_out" | "expected"
  ) => {
    const res = await fetch(`/api/room-assignments/${a.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        version: a.version,
        stayProgress,
      }),
    });
    if (res.ok) {
      setFeedback({
        tone: "ok",
        text: `${a.guestNames.join(", ") || a.label} marked ${stayProgress.replace("_", " ")}.`,
      });
      router.refresh();
    }
  };

  const handleCreateBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/properties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(blockForm),
    });
    const d = await res.json();
    if (!res.ok) {
      setFeedback({ tone: "err", text: d.error || "Failed." });
      return;
    }
    setBlockModalOpen(false);
    setFeedback({ tone: "ok", text: "Room block created." });
    router.refresh();
  };

  const copyHandoffSummary = async () => {
    const lines = activeAssignments.map(
      (a) =>
        `${a.propertyName} | ${a.roomTypeName} | ${a.guestNames.join(", ")} (${a.partySize}) | ${a.checkInDate} to ${a.checkOutDate} | Ref: ${a.confirmationReference || "Pending"}`
    );
    await navigator.clipboard.writeText(lines.join("\n"));
    setCopiedHandoff(true);
    setTimeout(() => setCopiedHandoff(false), 2000);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Rooms &amp; Stays
          </h1>
          <p className="text-sm text-stone-600">
            {activeAssignments.filter((a) => a.hotelBookingStatus === "hotel_confirmed").length}{" "}
            hotel-confirmed · {openRequests.length} unassigned request(s)
          </p>
        </div>

        {canEdit ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setBlockModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add block</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAssignForm({
                  requestId: "",
                  allocationId: snapshot.allocations[0]?.id || "",
                  guestIds: [],
                  label: "",
                  checkInDate: "2026-12-10",
                  checkOutDate: "2026-12-13",
                  partySize: 1,
                  overrideReason: "",
                  notes: "",
                });
                setAssignModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Assign room</span>
            </button>
          </div>
        ) : null}
      </div>

      {feedback ? (
        <div
          role={feedback.tone === "err" ? "alert" : "status"}
          aria-live="polite"
          className={`rounded-xl border px-4 py-2 text-xs font-medium ${
            feedback.tone === "err"
              ? "border-rose-300 bg-rose-50 text-rose-900"
              : "border-emerald-300 bg-emerald-50 text-emerald-950"
          }`}
        >
          {feedback.text}
        </div>
      ) : null}

      <div role="tablist" aria-label="Room views" className="tablist-scroll">
        {(
          [
            ["assignments", `Assignments (${activeAssignments.length})`],
            ["requests", `Queue (${openRequests.length})`],
            ["inventory", `Blocks (${snapshot.allocations.length})`],
            ["handoff", "Check-in & Handoff"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "assignments" ? (
        <div className="grid gap-3 md:grid-cols-2">
          {activeAssignments.map((a) => (
            <article
              key={a.id}
              className="rounded-2xl border border-stone-200 bg-white p-4 shadow-[0_1px_2px_rgb(28_25_23/0.04)] flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-stone-900">{a.label}</h2>
                    <p className="text-xs text-stone-600">
                      {a.propertyName} · {a.roomTypeName}
                    </p>
                  </div>
                  <span className="rounded-lg bg-stone-100 px-2 py-1 text-xs font-semibold text-stone-700">
                    {formatShortDateRange(a.checkInDate, a.checkOutDate)}
                  </span>
                </div>

                <p className="text-xs text-stone-700">
                  <strong>{a.guestNames.join(", ") || "No guests"}</strong> ·{" "}
                  {a.partySize} guest(s)
                  {a.confirmationReference
                    ? ` · Ref: ${a.confirmationReference}`
                    : ""}
                </p>

                <div className="flex flex-wrap gap-1.5">
                  {assignmentStatusBadge(a.assignmentStatus)}
                  {hotelStatusBadge(a.hotelBookingStatus, a.needsReconfirmation)}
                  <StatusBadge
                    tone={a.stayProgress === "checked_in" ? "confirmed" : "neutral"}
                    label={a.stayProgress.replace("_", " ")}
                  />
                </div>
              </div>

              {canEdit ? (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-stone-100">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => openConfirmModal(a)}
                      className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white"
                    >
                      <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {a.hotelBookingStatus === "hotel_confirmed"
                          ? "Edit"
                          : "Confirm"}
                      </span>
                    </button>
                    {a.stayProgress === "expected" ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuickStayProgress(a, "checked_in")
                        }
                        className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold text-stone-800 hover:bg-emerald-50"
                      >
                        Check in
                      </button>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleReleaseAssignment(a)}
                    className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-900 hover:bg-rose-50"
                  >
                    Release
                  </button>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}

      {tab === "requests" ? (
        openRequests.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            <span>Every room request is assigned.</span>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {openRequests.map((req) => (
              <article
                key={req.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-stone-900">
                      {req.guestName}
                    </h2>
                    <p className="text-xs text-stone-600">
                      {formatShortDateRange(req.checkInDate, req.checkOutDate)}{" "}
                      · Party of {req.partySize}
                    </p>
                  </div>
                  <StatusBadge
                    tone="warning"
                    label={req.status.replaceAll("_", " ")}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {req.preferredPropertyName ? (
                    <span className="rounded bg-stone-100 px-2 py-0.5 text-stone-700">
                      {req.preferredPropertyName}
                    </span>
                  ) : null}
                  {req.accessibleRequired ? (
                    <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-sky-900 font-medium">
                      Accessible
                    </span>
                  ) : null}
                  {req.cotRequired ? (
                    <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-900 font-medium">
                      Cot
                    </span>
                  ) : null}
                </div>
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => startAssignFromRequest(req)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-900 px-3 py-2 text-xs font-semibold text-white"
                  >
                    <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Assign room →</span>
                  </button>
                ) : null}
              </article>
            ))}
          </div>
        )
      ) : null}

      {tab === "inventory" ? (
        <div className="grid gap-3 md:grid-cols-2">
          {snapshot.allocations.map((alloc) => {
            const confPct =
              alloc.quantityTotal > 0
                ? (alloc.confirmedCount / alloc.quantityTotal) * 100
                : 0;
            const pendPct =
              alloc.quantityTotal > 0
                ? (alloc.pendingConfirmCount / alloc.quantityTotal) * 100
                : 0;

            return (
              <article
                key={alloc.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-stone-900">
                      {alloc.propertyName}
                    </h2>
                    <p className="text-xs text-stone-600">
                      {alloc.label} · {alloc.roomTypeName} (max {alloc.maxOccupancy})
                    </p>
                  </div>
                  <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-bold text-stone-800">
                    {alloc.availableCount} open / {alloc.quantityTotal}
                  </span>
                </div>

                <div className="space-y-1">
                  <div
                    className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100 flex"
                    aria-hidden="true"
                  >
                    <div
                      className="bg-emerald-600 h-full"
                      style={{ width: `${confPct}%` }}
                    />
                    <div
                      className="bg-amber-400 h-full"
                      style={{ width: `${pendPct}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap justify-between text-[11px] text-stone-600">
                    <span>
                      {alloc.confirmedCount} confirmed ·{" "}
                      {alloc.pendingConfirmCount} pending ref
                    </span>
                    <span>
                      {formatShortDateRange(alloc.startDate, alloc.endDate)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-stone-100">
                  <div className="flex gap-1.5">
                    {alloc.accessible ? (
                      <span className="rounded bg-sky-50 border border-sky-200 px-2 py-0.5 text-sky-900">
                        Accessible
                      </span>
                    ) : null}
                    {alloc.cotAvailable ? (
                      <span className="rounded bg-stone-100 px-2 py-0.5 text-stone-700">
                        Cot OK
                      </span>
                    ) : null}
                    {canViewRates && alloc.ratePerNightCents != null ? (
                      <span className="rounded bg-stone-100 px-2 py-0.5 font-semibold text-stone-800">
                        {alloc.currency}{" "}
                        {(alloc.ratePerNightCents / 100).toLocaleString()}/night
                      </span>
                    ) : null}
                  </div>
                  {canEdit && alloc.availableCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setAssignForm({
                          requestId: "",
                          allocationId: alloc.id,
                          guestIds: [],
                          label: "",
                          checkInDate: alloc.startDate,
                          checkOutDate: alloc.endDate,
                          partySize: 1,
                          overrideReason: "",
                          notes: "",
                        });
                        setAssignModalOpen(true);
                      }}
                      className="text-xs font-semibold text-rose-900 hover:underline"
                    >
                      + Assign here
                    </button>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      ) : null}

      {tab === "handoff" ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4">
            <div className="relative flex-1">
              <Search
                className="h-4 w-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search arrivals"
                value={arrivalQuery}
                onChange={(e) => setArrivalQuery(e.target.value)}
                placeholder="Quick search arriving guest or hotel…"
                className="w-full rounded-xl border border-stone-300 bg-white pl-9 pr-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copyHandoffSummary()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copiedHandoff ? "Copied!" : "Copy handoff"}</span>
              </button>
              {snapshot.membership.canExportData ? (
                <a
                  href="/api/exports?kind=hotel_handoff"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-900 px-3 py-2 text-xs font-semibold text-white"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Handoff CSV</span>
                </a>
              ) : null}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {filteredArrivals.map((a) => (
              <article
                key={a.id}
                className="rounded-2xl border border-stone-200 bg-white p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-sm text-stone-900 truncate">
                    {a.guestNames.join(", ") || a.label}
                  </p>
                  <p className="text-xs text-stone-600 truncate">
                    {a.propertyName} · {a.checkInDate} → {a.checkOutDate}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {hotelStatusBadge(a.hotelBookingStatus, a.needsReconfirmation)}
                    {a.confirmationReference ? (
                      <span className="rounded bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-700">
                        {a.confirmationReference}
                      </span>
                    ) : null}
                  </div>
                </div>

                {canEdit ? (
                  <div className="shrink-0">
                    {a.stayProgress === "expected" ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuickStayProgress(a, "checked_in")
                        }
                        className="rounded-xl bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                      >
                        Check in
                      </button>
                    ) : a.stayProgress === "checked_in" ? (
                      <button
                        type="button"
                        onClick={() =>
                          void handleQuickStayProgress(a, "checked_out")
                        }
                        className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
                      >
                        Check out
                      </button>
                    ) : (
                      <StatusBadge
                        tone="neutral"
                        label={a.stayProgress.replace("_", " ")}
                      />
                    )}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      ) : null}

      <ModalDialog
        open={assignModalOpen}
        onClose={() => setAssignModalOpen(false)}
        title="Assign room"
        subtitle="Validates inventory, dates, capacity, overlaps, and accessibility."
      >
        <form onSubmit={handleAssignSubmit} className="space-y-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="asg-block" className="text-xs font-semibold">
              Room block
            </label>
            <select
              id="asg-block"
              required
              value={assignForm.allocationId}
              onChange={(e) =>
                setAssignForm({ ...assignForm, allocationId: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
            >
              {snapshot.allocations.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.propertyName} — {a.roomTypeName} ({a.availableCount}/
                  {a.quantityTotal} open · Max {a.maxOccupancy})
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="asg-label" className="text-xs font-semibold">
              Label
            </label>
            <input
              id="asg-label"
              type="text"
              required
              value={assignForm.label}
              onChange={(e) =>
                setAssignForm({ ...assignForm, label: e.target.value })
              }
              placeholder="e.g., Room 302 · Nair"
              className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <fieldset className="rounded-xl border border-stone-200 p-2.5">
            <legend className="text-xs font-semibold text-stone-700 px-1">
              Guests
            </legend>
            <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto">
              {snapshot.guests.map((g) => (
                <label key={g.id} className="inline-flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={assignForm.guestIds.includes(g.id)}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? [...assignForm.guestIds, g.id]
                        : assignForm.guestIds.filter((id) => id !== g.id);
                      setAssignForm({
                        ...assignForm,
                        guestIds: next,
                        partySize: Math.max(1, next.length),
                      });
                    }}
                  />
                  <span className="truncate">{g.displayName}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-3 gap-2">
            <input
              type="date"
              aria-label="Check-in"
              required
              value={assignForm.checkInDate}
              onChange={(e) =>
                setAssignForm({ ...assignForm, checkInDate: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2 py-2 text-xs"
            />
            <input
              type="date"
              aria-label="Check-out"
              required
              value={assignForm.checkOutDate}
              onChange={(e) =>
                setAssignForm({ ...assignForm, checkOutDate: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2 py-2 text-xs"
            />
            <input
              type="number"
              aria-label="Party size"
              min={1}
              max={12}
              required
              value={assignForm.partySize}
              onChange={(e) =>
                setAssignForm({
                  ...assignForm,
                  partySize: Number(e.target.value) || 1,
                })
              }
              className="rounded-xl border border-stone-300 px-2 py-2 text-xs"
            />
          </div>

          {liveValidation &&
          (liveValidation.hardErrors.length > 0 ||
            liveValidation.warnings.length > 0) ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-1.5 text-xs">
              {liveValidation.hardErrors.map((err, i) => (
                <p key={i} className="font-semibold text-rose-900 flex gap-1.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{err.message}</span>
                </p>
              ))}
              {liveValidation.warnings.map((w, i) => (
                <p key={i} className="font-medium text-amber-950 flex gap-1.5">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{w.message}</span>
                </p>
              ))}
              {liveValidation.requiresOverride &&
              liveValidation.hardErrors.length === 0 ? (
                <input
                  type="text"
                  required
                  minLength={3}
                  aria-label="Override reason"
                  value={assignForm.overrideReason}
                  onChange={(e) =>
                    setAssignForm({
                      ...assignForm,
                      overrideReason: e.target.value,
                    })
                  }
                  placeholder="Required override reason…"
                  className="w-full rounded-lg border border-amber-400 bg-white px-2.5 py-2 text-xs"
                />
              ) : null}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setAssignModalOpen(false)}
              className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                assignForm.guestIds.length === 0 ||
                (liveValidation ? liveValidation.hardErrors.length > 0 : false)
              }
              className="rounded-xl bg-rose-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              Save assignment
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(confirmModalAssignment)}
        onClose={() => setConfirmModalAssignment(null)}
        title="Hotel booking evidence"
      >
        {confirmModalAssignment ? (
          <form onSubmit={handleUpdateAssignment} className="space-y-3">
            <select
              aria-label="Hotel booking status"
              value={confirmForm.hotelBookingStatus}
              onChange={(e) =>
                setConfirmForm({
                  ...confirmForm,
                  hotelBookingStatus: e.target
                    .value as typeof confirmForm.hotelBookingStatus,
                })
              }
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            >
              <option value="not_submitted">Not submitted</option>
              <option value="submitted">Sent to hotel · awaiting ref</option>
              <option value="hotel_confirmed">
                Hotel confirmed (ref required)
              </option>
              <option value="changed">Changed · needs re-confirmation</option>
              <option value="hotel_declined">Hotel declined</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                aria-label="Confirmation reference"
                required={confirmForm.hotelBookingStatus === "hotel_confirmed"}
                value={confirmForm.confirmationReference}
                onChange={(e) =>
                  setConfirmForm({
                    ...confirmForm,
                    confirmationReference: e.target.value,
                  })
                }
                placeholder="Confirmation ref #"
                className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                aria-label="Evidence source"
                value={confirmForm.confirmationSource}
                onChange={(e) =>
                  setConfirmForm({
                    ...confirmForm,
                    confirmationSource: e.target.value,
                  })
                }
                placeholder="Email / desk contact"
                className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                aria-label="Check-in"
                value={confirmForm.checkInDate}
                onChange={(e) =>
                  setConfirmForm({
                    ...confirmForm,
                    checkInDate: e.target.value,
                  })
                }
                className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
              />
              <input
                type="date"
                aria-label="Check-out"
                value={confirmForm.checkOutDate}
                onChange={(e) =>
                  setConfirmForm({
                    ...confirmForm,
                    checkOutDate: e.target.value,
                  })
                }
                className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmModalAssignment(null)}
                className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-rose-900 px-4 py-2 text-xs font-semibold text-white"
              >
                Save
              </button>
            </div>
          </form>
        ) : null}
      </ModalDialog>

      <ModalDialog
        open={blockModalOpen}
        onClose={() => setBlockModalOpen(false)}
        title="Add room block"
      >
        <form onSubmit={handleCreateBlock} className="space-y-3">
          <div className="flex gap-4 text-xs">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="radio"
                name="block-mode"
                checked={blockForm.mode === "block_only"}
                onChange={() =>
                  setBlockForm({ ...blockForm, mode: "block_only" })
                }
              />
              <span>Existing property</span>
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="radio"
                name="block-mode"
                checked={blockForm.mode === "property_with_block"}
                onChange={() =>
                  setBlockForm({ ...blockForm, mode: "property_with_block" })
                }
              />
              <span>New property</span>
            </label>
          </div>
          {blockForm.mode === "block_only" ? (
            <select
              aria-label="Property"
              value={blockForm.propertyId}
              onChange={(e) =>
                setBlockForm({ ...blockForm, propertyId: e.target.value })
              }
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            >
              {snapshot.properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              required
              placeholder="New hotel / property name"
              value={blockForm.propertyName}
              onChange={(e) =>
                setBlockForm({ ...blockForm, propertyName: e.target.value })
              }
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          )}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              placeholder="Block name"
              value={blockForm.blockLabel}
              onChange={(e) =>
                setBlockForm({ ...blockForm, blockLabel: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <input
              type="text"
              required
              placeholder="Room type"
              value={blockForm.roomTypeName}
              onChange={(e) =>
                setBlockForm({ ...blockForm, roomTypeName: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min={1}
              required
              aria-label="Rooms"
              value={blockForm.quantityTotal}
              onChange={(e) =>
                setBlockForm({
                  ...blockForm,
                  quantityTotal: Number(e.target.value) || 1,
                })
              }
              className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
            />
            <input
              type="date"
              required
              aria-label="Start"
              value={blockForm.startDate}
              onChange={(e) =>
                setBlockForm({ ...blockForm, startDate: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2 py-2 text-xs"
            />
            <input
              type="date"
              required
              aria-label="End"
              value={blockForm.endDate}
              onChange={(e) =>
                setBlockForm({ ...blockForm, endDate: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setBlockModalOpen(false)}
              className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-rose-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Save block
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
