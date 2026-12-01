"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BedDouble,
  Check,
  GitMerge,
  Home,
  LayoutGrid,
  Lock,
  MessageSquare,
  Phone,
  Plus,
  Search,
  Table2,
  UserPlus,
} from "lucide-react";
import type { WorkspaceSnapshot } from "@/lib/workspace-data";
import { canEditGuests } from "@/lib/permissions";
import { formatShortDateRange } from "@/lib/dates";
import { ModalDialog } from "./ModalDialog";
import { StatusBadge } from "./StatusBadge";

type GuestRow = WorkspaceSnapshot["guests"][number];

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function GuestsView({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const focusGuestId = searchParams.get("focus");

  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "needs_room" | "flags">("all");
  const [viewMode, setViewMode] = useState<"cards" | "households" | "table">(
    "cards"
  );
  const [selectedGuest, setSelectedGuest] = useState<GuestRow | null>(
    () => snapshot.guests.find((g) => g.id === focusGuestId) ?? null
  );
  const [showAddModal, setShowAddModal] = useState(
    searchParams.get("new") === "1"
  );
  const [mergePair, setMergePair] = useState<
    WorkspaceSnapshot["duplicatePairs"][number] | null
  >(null);

  const [addForm, setAddForm] = useState({
    displayName: "",
    preferredName: "",
    groupId: "",
    newGroupName: "",
    phone: "",
    email: "",
    preferredChannel: "whatsapp" as "whatsapp" | "phone" | "sms" | "email",
    side: "shared" as "bride" | "groom" | "shared" | "vendor",
    arrivalDate: "2026-12-10",
    departureDate: "2026-12-13",
    accommodationNeeded: false,
    accessibilityNeedFlag: false,
    dietaryNeedFlag: false,
    restrictedNotes: "",
    publicNotes: "",
  });
  const [addDuplicates, setAddDuplicates] = useState<
    Array<{ guestId: string; displayName: string; reasons: string[] }>
  >([]);
  const [saveStatus, setSaveStatus] = useState<{
    state: "idle" | "saving" | "saved" | "error";
    message?: string;
  }>({ state: "idle" });

  const [editForm, setEditForm] = useState<{
    displayName: string;
    preferredName: string;
    groupId: string;
    phone: string;
    email: string;
    preferredChannel: "whatsapp" | "phone" | "sms" | "email";
    side: "bride" | "groom" | "shared" | "vendor";
    arrivalDate: string;
    departureDate: string;
    accommodationNeeded: boolean;
    accessibilityNeedFlag: boolean;
    dietaryNeedFlag: boolean;
    restrictedNotes: string;
    publicNotes: string;
    version: number;
  } | null>(() => {
    const g = snapshot.guests.find((x) => x.id === focusGuestId);
    if (!g) return null;
    return {
      displayName: g.displayName,
      preferredName: g.preferredName || "",
      groupId: g.groupId || "",
      phone: g.phone || "",
      email: g.email || "",
      preferredChannel: g.preferredChannel,
      side: g.side,
      arrivalDate: g.arrivalDate || "",
      departureDate: g.departureDate || "",
      accommodationNeeded: g.accommodationNeeded,
      accessibilityNeedFlag: g.accessibilityNeedFlag,
      dietaryNeedFlag: g.dietaryNeedFlag,
      restrictedNotes: g.restrictedNotes || "",
      publicNotes: g.publicNotes || "",
      version: g.version,
    };
  });

  const [conflictData, setConflictData] = useState<{
    message: string;
    serverRecord: Record<string, unknown>;
  } | null>(null);

  const [requestRoomForm, setRequestRoomForm] = useState({
    open: false,
    partySize: 1,
    checkInDate: "2026-12-10",
    checkOutDate: "2026-12-13",
    accessibleRequired: false,
    cotRequired: false,
  });

  const canEdit = canEditGuests(snapshot.membership.role);
  const perms = snapshot.membership;

  const mainEvent =
    snapshot.events.find((e) => e.name.toLowerCase().includes("ceremony")) ??
    snapshot.events[0];

  const assignmentsByGuest = useMemo(() => {
    const map = new Map<
      string,
      WorkspaceSnapshot["assignments"][number][]
    >();
    for (const a of snapshot.assignments) {
      if (a.assignmentStatus === "released" || a.assignmentStatus === "cancelled") {
        continue;
      }
      for (const gid of a.guestIds) {
        const arr = map.get(gid) ?? [];
        arr.push(a);
        map.set(gid, arr);
      }
    }
    return map;
  }, [snapshot.assignments]);

  const requestsByGuest = useMemo(() => {
    const map = new Map<string, WorkspaceSnapshot["requests"][number]>();
    for (const r of snapshot.requests) {
      if (r.status !== "cancelled" && r.status !== "not_needed") {
        map.set(r.guestId, r);
      }
    }
    return map;
  }, [snapshot.requests]);

  const rsvpsByGuest = useMemo(() => {
    const map = new Map<string, WorkspaceSnapshot["rsvps"][number][]>();
    for (const r of snapshot.rsvps) {
      const arr = map.get(r.guestId) ?? [];
      arr.push(r);
      map.set(r.guestId, arr);
    }
    return map;
  }, [snapshot.rsvps]);

  const filteredGuests = useMemo(() => {
    const q = query.trim().toLowerCase();
    return snapshot.guests.filter((g) => {
      if (filter === "needs_room") {
        const assigned = assignmentsByGuest.get(g.id) ?? [];
        if (!g.accommodationNeeded || assigned.length > 0) return false;
      }
      if (filter === "flags") {
        if (!g.accessibilityNeedFlag && !g.dietaryNeedFlag) return false;
      }
      if (!q) return true;
      const haystack = [
        g.displayName,
        g.preferredName,
        g.groupName,
        g.phone,
        g.email,
        g.publicNotes,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [snapshot.guests, query, filter, assignmentsByGuest]);

  const householdBuckets = useMemo(() => {
    const buckets = new Map<string, { name: string; members: GuestRow[] }>();
    for (const g of filteredGuests) {
      const key = g.groupId || "__individual__";
      const name = g.groupName || "Individual guests";
      const existing = buckets.get(key) ?? { name, members: [] };
      existing.members.push(g);
      buckets.set(key, existing);
    }
    return [...buckets.entries()];
  }, [filteredGuests]);

  const openGuestDetail = (g: GuestRow) => {
    setSelectedGuest(g);
    setConflictData(null);
    setSaveStatus({ state: "idle" });
    setRequestRoomForm({
      open: false,
      partySize: 1,
      checkInDate: g.arrivalDate || "2026-12-10",
      checkOutDate: g.departureDate || "2026-12-13",
      accessibleRequired: g.accessibilityNeedFlag,
      cotRequired: false,
    });
    setEditForm({
      displayName: g.displayName,
      preferredName: g.preferredName || "",
      groupId: g.groupId || "",
      phone: g.phone || "",
      email: g.email || "",
      preferredChannel: g.preferredChannel,
      side: g.side,
      arrivalDate: g.arrivalDate || "",
      departureDate: g.departureDate || "",
      accommodationNeeded: g.accommodationNeeded,
      accessibilityNeedFlag: g.accessibilityNeedFlag,
      dietaryNeedFlag: g.dietaryNeedFlag,
      restrictedNotes: g.restrictedNotes || "",
      publicNotes: g.publicNotes || "",
      version: g.version,
    });
  };

  const handleCreateGuest = async (confirmDuplicate = false) => {
    setSaveStatus({ state: "saving", message: "Saving guest…" });
    try {
      const res = await fetch("/api/guests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          ...addForm,
          groupId: addForm.groupId || null,
          newGroupName: addForm.newGroupName || null,
          arrivalDate: addForm.arrivalDate || null,
          departureDate: addForm.departureDate || null,
          confirmDuplicate,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.code === "POTENTIAL_DUPLICATE") {
        setAddDuplicates(data.duplicates || []);
        setSaveStatus({
          state: "error",
          message: "Possible duplicate found. Review before saving.",
        });
        return;
      }
      if (!res.ok) {
        setSaveStatus({
          state: "error",
          message: data.error || "Could not create guest.",
        });
        return;
      }
      setSaveStatus({ state: "saved", message: "Guest added." });
      setShowAddModal(false);
      setAddDuplicates([]);
      router.refresh();
    } catch {
      setSaveStatus({
        state: "error",
        message: "Network error — details kept. Retry when online.",
      });
    }
  };

  const handleSaveGuest = async (forceOverwrite = false) => {
    if (!selectedGuest || !editForm) return;
    setSaveStatus({ state: "saving", message: "Saving changes…" });
    try {
      const res = await fetch(`/api/guests/${selectedGuest.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editForm,
          groupId: editForm.groupId || null,
          arrivalDate: editForm.arrivalDate || null,
          departureDate: editForm.departureDate || null,
          forceOverwrite,
        }),
      });
      const data = await res.json();
      if (res.status === 409 && data.code === "VERSION_CONFLICT") {
        setConflictData({
          message: data.error,
          serverRecord: data.serverRecord,
        });
        setSaveStatus({
          state: "error",
          message: "Conflict detected — resolve below.",
        });
        return;
      }
      if (!res.ok) {
        setSaveStatus({
          state: "error",
          message: data.error || "Could not save changes.",
        });
        return;
      }
      setConflictData(null);
      setEditForm({ ...editForm, version: data.version });
      setSaveStatus({ state: "saved", message: "Saved." });
      router.refresh();
    } catch {
      setSaveStatus({
        state: "error",
        message: "Network error — draft preserved locally.",
      });
    }
  };

  const handleRsvpChange = async (
    guestId: string,
    eventId: string,
    responseState: "pending" | "attending" | "declined" | "tentative"
  ) => {
    setSaveStatus({ state: "saving", message: "Updating RSVP…" });
    const res = await fetch("/api/rsvps", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ guestId, eventId, responseState, partyCount: 1 }),
    });
    if (res.ok) {
      setSaveStatus({ state: "saved", message: "RSVP updated." });
      router.refresh();
    }
  };

  const handleCreateRoomRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGuest) return;
    setSaveStatus({ state: "saving", message: "Creating room request…" });
    const res = await fetch("/api/accommodation-requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guestId: selectedGuest.id,
        partySize: requestRoomForm.partySize,
        checkInDate: requestRoomForm.checkInDate,
        checkOutDate: requestRoomForm.checkOutDate,
        accessibleRequired: requestRoomForm.accessibleRequired,
        cotRequired: requestRoomForm.cotRequired,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setSaveStatus({ state: "error", message: d.error || "Failed." });
    } else {
      setRequestRoomForm((prev) => ({ ...prev, open: false }));
      setSaveStatus({ state: "saved", message: "Sent to Rooms queue." });
      router.refresh();
    }
  };

  const handleMerge = async (primaryGuestId: string, duplicateGuestId: string) => {
    const res = await fetch("/api/guests/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ primaryGuestId, duplicateGuestId }),
    });
    if (res.ok) {
      setMergePair(null);
      setSaveStatus({ state: "saved", message: "Guests merged." });
      router.refresh();
    }
  };

  const roomPill = (g: GuestRow) => {
    const assigned = assignmentsByGuest.get(g.id) ?? [];
    if (assigned.length > 0) {
      const first = assigned[0];
      if (first.hotelBookingStatus === "hotel_confirmed") {
        return <StatusBadge tone="confirmed" label="Room confirmed" />;
      }
      return <StatusBadge tone="warning" label="Room pending ref" />;
    }
    if (requestsByGuest.get(g.id) || g.accommodationNeeded) {
      return <StatusBadge tone="urgent" label="Needs room" />;
    }
    return <StatusBadge tone="neutral" label="Own stay" />;
  };

  const renderGuestCard = (g: GuestRow) => {
    const guestRsvps = rsvpsByGuest.get(g.id) ?? [];
    const mainRsvp = mainEvent
      ? guestRsvps.find((r) => r.eventId === mainEvent.id)?.responseState ??
        "pending"
      : "pending";
    const attendingCount = guestRsvps.filter(
      (r) => r.responseState === "attending"
    ).length;

    return (
      <article
        key={g.id}
        className="rounded-2xl border border-stone-200 bg-white p-4 shadow-[0_1px_2px_rgb(28_25_23/0.04)] flex flex-col justify-between gap-3"
      >
        <div className="space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-900 font-bold text-xs">
                {initials(g.displayName)}
              </span>
              <div className="min-w-0">
                <h2 className="font-semibold text-stone-900 truncate">
                  {g.displayName}
                </h2>
                <p className="text-xs text-stone-500 truncate">
                  {g.groupName || "Individual"} ·{" "}
                  <span className="capitalize">{g.side}</span>
                </p>
              </div>
            </div>
            {roomPill(g)}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-stone-700 font-medium">
              {formatShortDateRange(g.arrivalDate, g.departureDate)}
            </span>
            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-stone-700">
              {attendingCount}/{snapshot.events.length} events
            </span>
            {g.accessibilityNeedFlag ? (
              <span className="rounded-md bg-sky-50 border border-sky-200 px-2 py-0.5 text-sky-900 font-medium">
                Accessible
              </span>
            ) : null}
            {g.dietaryNeedFlag ? (
              <span className="rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-900 font-medium">
                Dietary
              </span>
            ) : null}
          </div>

          {mainEvent && canEdit ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-stone-50 px-2.5 py-1.5">
              <span className="text-[11px] font-medium text-stone-600 truncate">
                {mainEvent.name}:
              </span>
              <div className="flex gap-1">
                {(["attending", "tentative", "declined"] as const).map(
                  (state) => (
                    <button
                      key={state}
                      type="button"
                      onClick={() =>
                        void handleRsvpChange(g.id, mainEvent.id, state)
                      }
                      aria-pressed={mainRsvp === state}
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold capitalize transition-colors min-h-[28px] ${
                        mainRsvp === state
                          ? state === "attending"
                            ? "bg-emerald-700 text-white"
                            : state === "declined"
                            ? "bg-rose-800 text-white"
                            : "bg-amber-600 text-white"
                          : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                      }`}
                    >
                      {state === "attending"
                        ? "Yes"
                        : state === "declined"
                        ? "No"
                        : "Maybe"}
                    </button>
                  )
                )}
              </div>
            </div>
          ) : null}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100">
          <div className="flex items-center gap-1.5">
            {perms.canViewContactDetails && g.phone ? (
              <>
                <a
                  href={`tel:${g.phone.replace(/\s+/g, "")}`}
                  aria-label={`Call ${g.displayName}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-100"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
                <Link
                  href={`/messages?guest=${g.id}`}
                  aria-label={`Message ${g.displayName}`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-100"
                >
                  <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </>
            ) : !perms.canViewContactDetails ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-stone-400">
                <Lock className="h-3 w-3" aria-hidden="true" />
                Private
              </span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => openGuestDetail(g)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            {canEdit ? "Edit / Details" : "Details"}
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Guests
          </h1>
          <p className="text-sm text-stone-600">
            {snapshot.guests.length} guests · {snapshot.groups.length} households
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            className="inline-flex rounded-xl border border-stone-200 bg-white p-1"
            role="group"
            aria-label="Layout view"
          >
            {(
              [
                ["cards", LayoutGrid, "Cards"],
                ["households", Home, "Households"],
                ["table", Table2, "Table"],
              ] as const
            ).map(([mode, Icon, label]) => (
              <button
                key={mode}
                type="button"
                aria-pressed={viewMode === mode}
                onClick={() => setViewMode(mode)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold min-h-[36px] ${
                  viewMode === mode
                    ? "bg-stone-900 text-white"
                    : "text-stone-600 hover:bg-stone-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          {canEdit ? (
            <button
              type="button"
              onClick={() => {
                setSaveStatus({ state: "idle" });
                setAddDuplicates([]);
                setShowAddModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-900 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-rose-800"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Add guest</span>
            </button>
          ) : null}
        </div>
      </div>

      {snapshot.duplicatePairs.length > 0 ? (
        <section
          aria-label="Possible duplicate guests"
          className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-amber-950 font-semibold text-xs">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {snapshot.duplicatePairs.length} duplicate candidate(s) ready to
                merge
              </span>
            </div>
            {canEdit ? (
              <button
                type="button"
                onClick={() => setMergePair(snapshot.duplicatePairs[0])}
                className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <GitMerge className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Merge {snapshot.duplicatePairs[0].guestAName}</span>
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      <search className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
        <div className="relative flex-1">
          <label htmlFor="guest-search" className="visually-hidden">
            Search guests
          </label>
          <Search
            className="h-4 w-4 text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="guest-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by name, household, or phone…"
            className="w-full rounded-xl border border-stone-300 bg-white pl-10 pr-4 py-2 text-sm text-stone-900"
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Guest filters">
          {(
            [
              ["all", `All (${snapshot.guests.length})`],
              ["needs_room", "Needs room"],
              ["flags", "Care / Dietary"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                filter === key
                  ? "border-rose-900 bg-rose-900 text-white"
                  : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </search>

      {viewMode === "cards" ? (
        filteredGuests.length === 0 ? (
          <p className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
            No guests match your search.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredGuests.map(renderGuestCard)}
          </div>
        )
      ) : null}

      {viewMode === "households" ? (
        <div className="space-y-4">
          {householdBuckets.map(([key, bucket]) => (
            <section
              key={key}
              className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3"
            >
              <div className="flex items-center justify-between border-b border-stone-100 pb-2">
                <h2 className="font-semibold text-stone-900 flex items-center gap-2">
                  <Home className="h-4 w-4 text-rose-900" aria-hidden="true" />
                  <span>{bucket.name}</span>
                </h2>
                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-700">
                  {bucket.members.length} guest(s)
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {bucket.members.map(renderGuestCard)}
              </div>
            </section>
          ))}
        </div>
      ) : null}

      {viewMode === "table" ? (
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="guest-table-caption"
          className="table-wrapper"
        >
          <table className="nuptial-table">
            <caption id="guest-table-caption" className="visually-hidden">
              Guests table
            </caption>
            <thead>
              <tr>
                <th scope="col">Guest</th>
                <th scope="col">Stay</th>
                <th scope="col">Room</th>
                <th scope="col">Events</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredGuests.map((g) => {
                const attending = (rsvpsByGuest.get(g.id) ?? []).filter(
                  (r) => r.responseState === "attending"
                ).length;
                return (
                  <tr key={g.id}>
                    <th scope="row">
                      <p className="font-semibold text-stone-900">
                        {g.displayName}
                      </p>
                      <p className="text-xs font-normal text-stone-500">
                        {g.groupName || "Individual"}
                      </p>
                    </th>
                    <td data-label="Stay" className="text-xs text-stone-700">
                      {formatShortDateRange(g.arrivalDate, g.departureDate)}
                    </td>
                    <td data-label="Room">{roomPill(g)}</td>
                    <td data-label="Events" className="text-xs text-stone-700">
                      {attending}/{snapshot.events.length}
                    </td>
                    <td data-label="Action">
                      <button
                        type="button"
                        onClick={() => openGuestDetail(g)}
                        className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800"
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <ModalDialog
        open={Boolean(selectedGuest && editForm)}
        onClose={() => setSelectedGuest(null)}
        title={selectedGuest ? selectedGuest.displayName : "Guest details"}
        subtitle={
          selectedGuest
            ? `${selectedGuest.groupName || "Individual"} · v${editForm?.version ?? selectedGuest.version}`
            : undefined
        }
      >
        {selectedGuest && editForm ? (
          <div className="space-y-4">
            {saveStatus.state !== "idle" ? (
              <div
                role={saveStatus.state === "error" ? "alert" : "status"}
                aria-live="polite"
                className={`rounded-xl border px-3.5 py-2 text-xs font-medium ${
                  saveStatus.state === "error"
                    ? "border-rose-300 bg-rose-50 text-rose-900"
                    : saveStatus.state === "saved"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-950"
                    : "border-stone-300 bg-stone-50 text-stone-800"
                }`}
              >
                {saveStatus.message}
              </div>
            ) : null}

            {conflictData ? (
              <div
                role="alert"
                className="rounded-xl border border-amber-400 bg-amber-50 p-3.5 space-y-2.5 text-xs"
              >
                <p className="font-semibold text-amber-950">
                  {conflictData.message}
                </p>
                <div className="bg-white rounded-lg p-2.5 border border-amber-200 space-y-1">
                  <p>
                    <strong>Server:</strong>{" "}
                    {String(conflictData.serverRecord.displayName || "")} (
                    {String(conflictData.serverRecord.arrivalDate || "—")} to{" "}
                    {String(conflictData.serverRecord.departureDate || "—")})
                  </p>
                  <p>
                    <strong>Your draft:</strong> {editForm.displayName} (
                    {editForm.arrivalDate || "—"} to{" "}
                    {editForm.departureDate || "—"})
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const srv = conflictData.serverRecord;
                      setEditForm({
                        ...editForm,
                        displayName: String(srv.displayName || ""),
                        arrivalDate: String(srv.arrivalDate || ""),
                        departureDate: String(srv.departureDate || ""),
                        version: Number(srv.version || editForm.version + 1),
                      });
                      setConflictData(null);
                    }}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-semibold"
                  >
                    Use server version
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSaveGuest(true)}
                    className="rounded-lg bg-rose-900 px-3 py-1.5 font-semibold text-white"
                  >
                    Keep my draft
                  </button>
                </div>
              </div>
            ) : null}

            <section className="space-y-1.5">
              <h2 className="text-xs font-bold uppercase tracking-wide text-stone-600">
                Event RSVPs
              </h2>
              <div className="grid gap-1.5">
                {snapshot.events.map((evt) => {
                  const state =
                    (rsvpsByGuest.get(selectedGuest.id) ?? []).find(
                      (r) => r.eventId === evt.id
                    )?.responseState ?? "pending";
                  return (
                    <div
                      key={evt.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-stone-200 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-stone-900">
                        {evt.name}
                      </span>
                      <select
                        aria-label={`RSVP for ${evt.name}`}
                        disabled={!canEdit}
                        value={state}
                        onChange={(e) =>
                          void handleRsvpChange(
                            selectedGuest.id,
                            evt.id,
                            e.target.value as
                              | "pending"
                              | "attending"
                              | "declined"
                              | "tentative"
                          )
                        }
                        className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs min-h-[36px]"
                      >
                        <option value="pending">Pending</option>
                        <option value="attending">Attending</option>
                        <option value="tentative">Tentative</option>
                        <option value="declined">Declined</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                {roomPill(selectedGuest)}
                {canEdit &&
                !(assignmentsByGuest.get(selectedGuest.id)?.length) &&
                !requestsByGuest.get(selectedGuest.id) ? (
                  <button
                    type="button"
                    onClick={() =>
                      setRequestRoomForm((p) => ({ ...p, open: !p.open }))
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Request room</span>
                  </button>
                ) : (
                  <Link
                    href="/rooms"
                    className="text-xs font-semibold text-rose-900 hover:underline"
                  >
                    Open in Rooms →
                  </Link>
                )}
              </div>

              {requestRoomForm.open ? (
                <form
                  onSubmit={handleCreateRoomRequest}
                  className="pt-2 border-t border-stone-200 space-y-2"
                >
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="date"
                      aria-label="Check-in date"
                      required
                      value={requestRoomForm.checkInDate}
                      onChange={(e) =>
                        setRequestRoomForm((p) => ({
                          ...p,
                          checkInDate: e.target.value,
                        }))
                      }
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="date"
                      aria-label="Check-out date"
                      required
                      value={requestRoomForm.checkOutDate}
                      onChange={(e) =>
                        setRequestRoomForm((p) => ({
                          ...p,
                          checkOutDate: e.target.value,
                        }))
                      }
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-rose-900 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Submit room request
                  </button>
                </form>
              ) : null}
            </section>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleSaveGuest(false);
              }}
              className="space-y-3"
            >
              <div className="flex flex-col gap-1">
                <label htmlFor="edit-name" className="text-xs font-semibold">
                  Full name
                </label>
                <input
                  id="edit-name"
                  type="text"
                  required
                  disabled={!canEdit}
                  value={editForm.displayName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, displayName: e.target.value })
                  }
                  className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label htmlFor="edit-arr" className="text-xs font-semibold">
                    Arrival
                  </label>
                  <input
                    id="edit-arr"
                    type="date"
                    disabled={!canEdit}
                    value={editForm.arrivalDate}
                    onChange={(e) =>
                      setEditForm({ ...editForm, arrivalDate: e.target.value })
                    }
                    className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="edit-dep" className="text-xs font-semibold">
                    Departure
                  </label>
                  <input
                    id="edit-dep"
                    type="date"
                    disabled={!canEdit}
                    value={editForm.departureDate}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        departureDate: e.target.value,
                      })
                    }
                    className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              {perms.canViewContactDetails ? (
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="edit-phone" className="text-xs font-semibold">
                      Phone
                    </label>
                    <input
                      id="edit-phone"
                      type="tel"
                      disabled={!canEdit}
                      value={editForm.phone}
                      onChange={(e) =>
                        setEditForm({ ...editForm, phone: e.target.value })
                      }
                      className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="edit-email" className="text-xs font-semibold">
                      Email
                    </label>
                    <input
                      id="edit-email"
                      type="email"
                      disabled={!canEdit}
                      value={editForm.email}
                      onChange={(e) =>
                        setEditForm({ ...editForm, email: e.target.value })
                      }
                      className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
                    />
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap gap-3 text-xs pt-1">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={editForm.accommodationNeeded}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        accommodationNeeded: e.target.checked,
                      })
                    }
                  />
                  <span>Needs room</span>
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={editForm.accessibilityNeedFlag}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        accessibilityNeedFlag: e.target.checked,
                      })
                    }
                  />
                  <span>Accessible</span>
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    disabled={!canEdit}
                    checked={editForm.dietaryNeedFlag}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        dietaryNeedFlag: e.target.checked,
                      })
                    }
                  />
                  <span>Dietary</span>
                </label>
              </div>

              {perms.canViewSensitiveNotes ? (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="edit-restricted"
                    className="text-xs font-semibold flex items-center gap-1"
                  >
                    <Lock className="h-3 w-3 text-rose-900" aria-hidden="true" />
                    <span>Restricted notes</span>
                  </label>
                  <textarea
                    id="edit-restricted"
                    rows={2}
                    disabled={!canEdit}
                    value={editForm.restrictedNotes}
                    onChange={(e) =>
                      setEditForm({
                        ...editForm,
                        restrictedNotes: e.target.value,
                      })
                    }
                    className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
                  />
                </div>
              ) : null}

              {canEdit ? (
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelectedGuest(null)}
                    className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold text-stone-700"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saveStatus.state === "saving"}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-900 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save</span>
                  </button>
                </div>
              ) : null}
            </form>
          </div>
        ) : null}
      </ModalDialog>

      <ModalDialog
        open={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add guest"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleCreateGuest(false);
          }}
          className="space-y-3"
        >
          {addDuplicates.length > 0 ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-2 text-xs">
              <p className="font-semibold text-amber-950">
                Possible match already exists:
              </p>
              <ul className="list-disc pl-4">
                {addDuplicates.map((d) => (
                  <li key={d.guestId}>
                    <strong>{d.displayName}</strong> ({d.reasons.join(", ")})
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => void handleCreateGuest(true)}
                className="rounded-lg bg-stone-900 px-3 py-1.5 font-semibold text-white"
              >
                Create separately anyway
              </button>
            </div>
          ) : null}

          <div className="flex flex-col gap-1">
            <label htmlFor="add-name" className="text-xs font-semibold">
              Full name <span aria-hidden="true">*</span>
            </label>
            <input
              id="add-name"
              type="text"
              required
              autoFocus
              value={addForm.displayName}
              onChange={(e) =>
                setAddForm({ ...addForm, displayName: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="flex flex-col gap-1">
              <label htmlFor="add-group" className="text-xs font-semibold">
                Household
              </label>
              <select
                id="add-group"
                value={addForm.groupId}
                onChange={(e) =>
                  setAddForm({ ...addForm, groupId: e.target.value })
                }
                className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
              >
                <option value="">Individual</option>
                {snapshot.groups.map((grp) => (
                  <option key={grp.id} value={grp.id}>
                    {grp.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="add-side" className="text-xs font-semibold">
                Side
              </label>
              <select
                id="add-side"
                value={addForm.side}
                onChange={(e) =>
                  setAddForm({
                    ...addForm,
                    side: e.target.value as typeof addForm.side,
                  })
                }
                className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
              >
                <option value="shared">Shared</option>
                <option value="bride">Bride</option>
                <option value="groom">Groom</option>
                <option value="vendor">Vendor</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="tel"
              aria-label="Phone"
              placeholder="Phone"
              value={addForm.phone}
              onChange={(e) =>
                setAddForm({ ...addForm, phone: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <input
              type="email"
              aria-label="Email"
              placeholder="Email"
              value={addForm.email}
              onChange={(e) =>
                setAddForm({ ...addForm, email: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <input
              type="date"
              aria-label="Arrival"
              value={addForm.arrivalDate}
              onChange={(e) =>
                setAddForm({ ...addForm, arrivalDate: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
            />
            <input
              type="date"
              aria-label="Departure"
              value={addForm.departureDate}
              onChange={(e) =>
                setAddForm({ ...addForm, departureDate: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={addForm.accommodationNeeded}
              onChange={(e) =>
                setAddForm({
                  ...addForm,
                  accommodationNeeded: e.target.checked,
                })
              }
            />
            <span>Needs hotel room (adds to Rooms queue)</span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1 rounded-xl bg-rose-900 px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save guest</span>
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(mergePair)}
        onClose={() => setMergePair(null)}
        title="Merge duplicate guests"
      >
        {mergePair ? (
          <div className="space-y-3 text-xs">
            <p className="text-stone-700">
              Match: <strong>{mergePair.reasons.join(", ")}</strong>. Pick which
              record to keep:
            </p>
            <div className="grid sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  void handleMerge(mergePair.guestAId, mergePair.guestBId)
                }
                className="rounded-xl border border-stone-300 p-3 text-left hover:border-rose-400"
              >
                <p className="font-semibold text-stone-900">
                  Keep {mergePair.guestAName}
                </p>
                <p className="text-stone-500 mt-1">
                  Fold {mergePair.guestBName} into this profile
                </p>
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleMerge(mergePair.guestBId, mergePair.guestAId)
                }
                className="rounded-xl border border-stone-300 p-3 text-left hover:border-rose-400"
              >
                <p className="font-semibold text-stone-900">
                  Keep {mergePair.guestBName}
                </p>
                <p className="text-stone-500 mt-1">
                  Fold {mergePair.guestAName} into this profile
                </p>
              </button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
