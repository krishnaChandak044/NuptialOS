"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  Building2,
  CalendarClock,
  CheckSquare,
  IndianRupee,
  Lock,
  Plus,
  Printer,
} from "lucide-react";
import type { WorkspaceSnapshot } from "@/lib/workspace-data";
import {
  canEditEvents,
  canEditTasks,
  canEditVendors,
} from "@/lib/permissions";
import { formatEventDateTime, todayIsoDate } from "@/lib/dates";
import { ModalDialog } from "./ModalDialog";
import { StatusBadge } from "./StatusBadge";

type PlanTab = "runsheet" | "tasks" | "vendors" | "events";

export function PlanView({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as PlanTab) || "runsheet";

  const [tab, setTab] = useState<PlanTab>(
    ["runsheet", "tasks", "vendors", "events"].includes(initialTab)
      ? initialTab
      : "runsheet"
  );
  const [taskFilter, setTaskFilter] = useState<
    "all" | "mine" | "overdue" | "blocked" | "unassigned"
  >("all");
  const [feedback, setFeedback] = useState<string | null>(null);

  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventForm, setEventForm] = useState({
    name: "",
    startAt: "2026-12-12T10:00",
    timezone: snapshot.workspace.timezone,
    venueName: "",
  });

  const [runItemModalOpen, setRunItemModalOpen] = useState(false);
  const [runItemForm, setRunItemForm] = useState({
    eventId: snapshot.events[0]?.id || "",
    title: "",
    startAt: "2026-12-12T09:00",
    location: "",
    setupRequirements: "",
    contingencyNotes: "",
  });

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskForm, setTaskForm] = useState({
    title: "",
    description: "",
    ownerUserId: snapshot.currentUser.id,
    dueDate: todayIsoDate(snapshot.workspace.timezone),
    priority: "medium" as "low" | "medium" | "high" | "urgent",
  });

  const [vendorModalOpen, setVendorModalOpen] = useState(false);
  const [vendorForm, setVendorForm] = useState({
    name: "",
    category: "catering" as
      | "venue"
      | "catering"
      | "decor"
      | "photography"
      | "music"
      | "transport"
      | "hospitality"
      | "other",
    contactName: "",
    contactPhone: "",
    plannedAmountRupees: 0,
    paidAmountRupees: 0,
    dueDate: "2026-12-06",
  });

  const canModifyEvents = canEditEvents(snapshot.membership.role);
  const canModifyTasks = canEditTasks(snapshot.membership.role);
  const canModifyVendors = canEditVendors(snapshot.membership.role);
  const today = todayIsoDate(snapshot.workspace.timezone);

  const filteredTasks = useMemo(() => {
    return snapshot.tasks.filter((t) => {
      if (taskFilter === "mine") return t.ownerUserId === snapshot.currentUser.id;
      if (taskFilter === "overdue") {
        return (
          t.status !== "done" &&
          t.status !== "cancelled" &&
          Boolean(t.dueDate && t.dueDate < today)
        );
      }
      if (taskFilter === "blocked") return t.status === "blocked";
      if (taskFilter === "unassigned") return !t.ownerUserId && t.status !== "done";
      return true;
    });
  }, [snapshot.tasks, taskFilter, snapshot.currentUser.id, today]);

  const budgetSummary = useMemo(() => {
    if (!snapshot.canViewFinances) return null;
    const planned = snapshot.vendors.reduce(
      (s, v) => s + (v.plannedAmountCents ?? 0),
      0
    );
    const paid = snapshot.vendors.reduce(
      (s, v) => s + (v.paidAmountCents ?? 0),
      0
    );
    const due = snapshot.vendors.reduce(
      (s, v) => s + (v.dueAmountCents ?? 0),
      0
    );
    const pct = planned > 0 ? Math.round((paid / planned) * 100) : 0;
    return { planned, paid, due, pct };
  }, [snapshot.vendors, snapshot.canViewFinances]);

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...eventForm,
        startAt: new Date(eventForm.startAt).toISOString(),
      }),
    });
    if (res.ok) {
      setEventModalOpen(false);
      setFeedback(`Added event "${eventForm.name}".`);
      router.refresh();
    }
  };

  const handleCreateRunItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/schedule-items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...runItemForm,
        startAt: new Date(runItemForm.startAt).toISOString(),
      }),
    });
    if (res.ok) {
      setRunItemModalOpen(false);
      setFeedback(`Added run-sheet item "${runItemForm.title}".`);
      router.refresh();
    }
  };

  const handleRunItemStatus = async (
    item: WorkspaceSnapshot["scheduleItems"][number],
    status: "pending" | "ready" | "in_progress" | "completed" | "delayed"
  ) => {
    const res = await fetch(`/api/schedule-items/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: item.version, status }),
    });
    if (res.ok) {
      setFeedback(`Run sheet: "${item.title}" → ${status.replace("_", " ")}.`);
      router.refresh();
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        ...taskForm,
        ownerUserId: taskForm.ownerUserId || null,
        dueDate: taskForm.dueDate || null,
      }),
    });
    if (res.ok) {
      setTaskModalOpen(false);
      setTaskForm({
        title: "",
        description: "",
        ownerUserId: snapshot.currentUser.id,
        dueDate: today,
        priority: "medium",
      });
      setFeedback("Task added.");
      router.refresh();
    }
  };

  const handleUpdateTaskStatus = async (
    task: WorkspaceSnapshot["tasks"][number],
    status: "not_started" | "in_progress" | "done" | "blocked" | "cancelled"
  ) => {
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: task.version, status }),
    });
    if (res.ok) {
      setFeedback(`Updated "${task.title}" → ${status.replace("_", " ")}.`);
      router.refresh();
    }
  };

  const handleReassignTask = async (
    task: WorkspaceSnapshot["tasks"][number],
    ownerUserId: string
  ) => {
    const res = await fetch(`/api/tasks/${task.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        version: task.version,
        ownerUserId: ownerUserId || null,
      }),
    });
    if (res.ok) {
      setFeedback("Task owner updated.");
      router.refresh();
    }
  };

  const handleCreateVendor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/vendors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: vendorForm.name,
        category: vendorForm.category,
        contactName: vendorForm.contactName || null,
        contactPhone: vendorForm.contactPhone || null,
        plannedAmountCents: Math.round(vendorForm.plannedAmountRupees * 100),
        paidAmountCents: Math.round(vendorForm.paidAmountRupees * 100),
        dueDate: vendorForm.dueDate || null,
      }),
    });
    if (res.ok) {
      setVendorModalOpen(false);
      setFeedback(`Added vendor "${vendorForm.name}".`);
      router.refresh();
    }
  };

  const handleVendorStatus = async (
    v: WorkspaceSnapshot["vendors"][number],
    agreementStatus: "quoted" | "contracted" | "deposit_paid" | "settled"
  ) => {
    const res = await fetch(`/api/vendors/${v.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        version: v.version,
        agreementStatus,
        paidAmountCents:
          agreementStatus === "settled"
            ? v.plannedAmountCents ?? undefined
            : undefined,
      }),
    });
    if (res.ok) {
      setFeedback(`Updated ${v.name} → ${agreementStatus.replace("_", " ")}.`);
      router.refresh();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Plan &amp; Operations
          </h1>
          <p className="text-sm text-stone-600">
            Run sheet, tasks, vendors &amp; budget, and wedding events.
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          {tab === "runsheet" ? (
            <>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Print run sheet</span>
              </button>
              {canModifyEvents ? (
                <button
                  type="button"
                  onClick={() => setRunItemModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-900 px-3.5 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add cue</span>
                </button>
              ) : null}
            </>
          ) : tab === "tasks" && canModifyTasks ? (
            <button
              type="button"
              onClick={() => setTaskModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-900 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add task</span>
            </button>
          ) : tab === "vendors" && canModifyVendors ? (
            <button
              type="button"
              onClick={() => setVendorModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-900 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add vendor</span>
            </button>
          ) : tab === "events" && canModifyEvents ? (
            <button
              type="button"
              onClick={() => setEventModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-900 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add event</span>
            </button>
          ) : null}
        </div>
      </div>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-950"
        >
          {feedback}
        </div>
      ) : null}

      <div role="tablist" aria-label="Plan sections" className="no-print tablist-scroll">
        {(
          [
            ["runsheet", `Run Sheet (${snapshot.scheduleItems.length})`],
            ["tasks", `Tasks (${snapshot.tasks.length})`],
            ["vendors", `Vendors & Budget (${snapshot.vendors.length})`],
            ["events", `Events (${snapshot.events.length})`],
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

      {/* TAB 1: Run Sheet */}
      {tab === "runsheet" ? (
        <div className="space-y-3">
          {snapshot.scheduleItems.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-stone-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-rose-50 border border-rose-200 px-2 py-0.5 text-xs font-semibold text-rose-900">
                    {formatEventDateTime(item.startAt, item.eventTimezone)}
                  </span>
                  <span className="text-xs font-medium text-stone-500">
                    {item.eventName}
                  </span>
                </div>
                <h2 className="font-semibold text-stone-900">{item.title}</h2>
                <p className="text-xs text-stone-600">
                  {item.location || "Location TBD"} · Owner:{" "}
                  <strong>{item.ownerName || "Unassigned"}</strong>
                </p>
                {item.setupRequirements || item.contingencyNotes ? (
                  <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                    {item.setupRequirements ? (
                      <span className="rounded bg-stone-100 px-2 py-0.5 text-stone-700">
                        Setup: {item.setupRequirements}
                      </span>
                    ) : null}
                    {item.contingencyNotes ? (
                      <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-amber-900">
                        Plan B: {item.contingencyNotes}
                      </span>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {canModifyEvents ? (
                  <select
                    aria-label={`Status for ${item.title}`}
                    value={item.status}
                    onChange={(e) =>
                      void handleRunItemStatus(
                        item,
                        e.target.value as typeof item.status
                      )
                    }
                    className="rounded-xl border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold min-h-[40px]"
                  >
                    <option value="pending">Pending</option>
                    <option value="ready">Ready</option>
                    <option value="in_progress">In progress</option>
                    <option value="completed">Completed</option>
                    <option value="delayed">Delayed</option>
                  </select>
                ) : (
                  <StatusBadge
                    tone={
                      item.status === "completed" || item.status === "ready"
                        ? "confirmed"
                        : item.status === "delayed"
                        ? "urgent"
                        : "neutral"
                    }
                    label={item.status.replace("_", " ")}
                  />
                )}
              </div>
            </article>
          ))}
        </div>
      ) : null}

      {/* TAB 2: Tasks */}
      {tab === "tasks" ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Task filters">
            {(
              [
                ["all", "All"],
                ["mine", "Mine"],
                ["overdue", "Overdue"],
                ["blocked", "Blocked"],
                ["unassigned", "Unassigned"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                aria-pressed={taskFilter === k}
                onClick={() => setTaskFilter(k)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                  taskFilter === k
                    ? "border-rose-900 bg-rose-900 text-white"
                    : "border-stone-300 bg-white text-stone-700"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {filteredTasks.map((t) => {
              const isOverdue =
                t.status !== "done" &&
                t.status !== "cancelled" &&
                Boolean(t.dueDate && t.dueDate < today);
              return (
                <article
                  key={t.id}
                  className="rounded-2xl border border-stone-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <CheckSquare className="h-4 w-4 text-rose-900 shrink-0" aria-hidden="true" />
                      <h2 className="font-semibold text-sm text-stone-900">
                        {t.title}
                      </h2>
                      {isOverdue ? (
                        <StatusBadge tone="urgent" label="Overdue" />
                      ) : null}
                      {t.status === "blocked" ? (
                        <StatusBadge tone="urgent" label="Blocked" />
                      ) : null}
                      {t.status === "done" ? (
                        <StatusBadge tone="confirmed" label="Done" />
                      ) : null}
                    </div>
                    <p className="text-xs text-stone-600">
                      {t.priority.toUpperCase()} · Due {t.dueDate || "TBD"}
                      {t.description ? ` · ${t.description}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      aria-label={`Owner for ${t.title}`}
                      disabled={!canModifyTasks}
                      value={t.ownerUserId || ""}
                      onChange={(e) =>
                        void handleReassignTask(t, e.target.value)
                      }
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs min-h-[38px]"
                    >
                      <option value="">Unassigned</option>
                      {snapshot.members
                        .filter((m) => m.status === "active")
                        .map((m) => (
                          <option key={m.userId} value={m.userId}>
                            {m.userName}
                          </option>
                        ))}
                    </select>
                    <select
                      aria-label={`Status for ${t.title}`}
                      disabled={!canModifyTasks}
                      value={t.status}
                      onChange={(e) =>
                        void handleUpdateTaskStatus(
                          t,
                          e.target.value as typeof t.status
                        )
                      }
                      className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs min-h-[38px]"
                    >
                      <option value="not_started">Not started</option>
                      <option value="in_progress">In progress</option>
                      <option value="blocked">Blocked</option>
                      <option value="done">Done</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* TAB 3: Vendors & Budget */}
      {tab === "vendors" ? (
        <div className="space-y-4">
          {budgetSummary ? (
            <section className="rounded-2xl border border-stone-200 bg-white p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold uppercase tracking-wide text-stone-600 flex items-center gap-1.5">
                  <IndianRupee className="h-4 w-4 text-rose-900" aria-hidden="true" />
                  <span>Budget Progress ({budgetSummary.pct}% paid)</span>
                </h2>
                <div className="flex flex-wrap gap-3 text-xs">
                  <span>
                    Planned:{" "}
                    <strong>
                      INR {(budgetSummary.planned / 100).toLocaleString()}
                    </strong>
                  </span>
                  <span className="text-emerald-800">
                    Paid:{" "}
                    <strong>
                      INR {(budgetSummary.paid / 100).toLocaleString()}
                    </strong>
                  </span>
                  <span className="text-amber-800">
                    Due:{" "}
                    <strong>
                      INR {(budgetSummary.due / 100).toLocaleString()}
                    </strong>
                  </span>
                </div>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-stone-100"
                aria-hidden="true"
              >
                <div
                  className="h-full bg-emerald-600 rounded-full"
                  style={{ width: `${budgetSummary.pct}%` }}
                />
              </div>
            </section>
          ) : (
            <div className="rounded-2xl border border-stone-200 bg-stone-50 p-3.5 text-xs text-stone-600 flex items-center gap-2">
              <Lock className="h-4 w-4" aria-hidden="true" />
              <span>Financial totals are restricted for your role.</span>
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            {snapshot.vendors.map((v) => (
              <article
                key={v.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-stone-900 flex items-center gap-1.5">
                      <Building2 className="h-4 w-4 text-rose-900 shrink-0" aria-hidden="true" />
                      <span>{v.name}</span>
                    </h2>
                    <p className="text-xs text-stone-600 capitalize">
                      {v.category}
                      {v.contactName ? ` · ${v.contactName}` : ""}
                      {v.contactPhone ? ` · ${v.contactPhone}` : ""}
                    </p>
                  </div>
                  <StatusBadge
                    tone={
                      v.agreementStatus === "settled"
                        ? "confirmed"
                        : v.agreementStatus === "disputed"
                        ? "urgent"
                        : "info"
                    }
                    label={v.agreementStatus.replace("_", " ")}
                  />
                </div>

                {snapshot.canViewFinances && v.plannedAmountCents != null ? (
                  <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-stone-50 px-3 py-2 text-xs">
                    <span>
                      Planned:{" "}
                      <strong>
                        {v.currency} {(v.plannedAmountCents / 100).toLocaleString()}
                      </strong>
                    </span>
                    <span>
                      Due:{" "}
                      <strong>
                        {v.currency}{" "}
                        {((v.dueAmountCents ?? 0) / 100).toLocaleString()}
                      </strong>
                    </span>
                    <span>Due date: {v.dueDate || "TBD"}</span>
                  </div>
                ) : null}

                {canModifyVendors ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {(
                      ["contracted", "deposit_paid", "settled"] as const
                    ).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => void handleVendorStatus(v, st)}
                        disabled={v.agreementStatus === st}
                        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-40 capitalize"
                      >
                        Mark {st.replace("_", " ")}
                      </button>
                    ))}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      ) : null}

      {/* TAB 4: Events */}
      {tab === "events" ? (
        <div className="grid gap-3 md:grid-cols-2">
          {snapshot.events.map((evt) => {
            const evtRsvps = snapshot.rsvps.filter((r) => r.eventId === evt.id);
            const attending = evtRsvps.filter(
              (r) => r.responseState === "attending"
            ).length;
            const tentative = evtRsvps.filter(
              (r) => r.responseState === "tentative"
            ).length;
            const declined = evtRsvps.filter(
              (r) => r.responseState === "declined"
            ).length;

            return (
              <article
                key={evt.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-stone-900 flex items-center gap-1.5">
                      <CalendarClock className="h-4 w-4 text-rose-900" aria-hidden="true" />
                      <span>{evt.name}</span>
                    </h2>
                    <p className="text-xs font-medium text-rose-900 mt-0.5">
                      {formatEventDateTime(evt.startAt, evt.timezone)}
                    </p>
                  </div>
                  <StatusBadge
                    tone={evt.status === "confirmed" ? "confirmed" : "neutral"}
                    label={evt.status}
                  />
                </div>
                <p className="text-xs text-stone-600">
                  {evt.venueName || "Venue TBD"}
                  {evt.address ? ` · ${evt.address}` : ""}
                </p>
                <div className="flex flex-wrap gap-2 text-xs pt-1 border-t border-stone-100">
                  <span className="text-emerald-800 font-semibold">
                    {attending} attending
                  </span>
                  <span className="text-amber-700">{tentative} tentative</span>
                  <span className="text-stone-500">{declined} declined</span>
                </div>
              </article>
            );
          })}
        </div>
      ) : null}

      {/* Modals */}
      <ModalDialog
        open={runItemModalOpen}
        onClose={() => setRunItemModalOpen(false)}
        title="Add run-sheet cue"
      >
        <form onSubmit={handleCreateRunItem} className="space-y-3">
          <select
            aria-label="Event"
            value={runItemForm.eventId}
            onChange={(e) =>
              setRunItemForm({ ...runItemForm, eventId: e.target.value })
            }
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          >
            {snapshot.events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Cue title (e.g., Dhol & Baraat lineup)"
            value={runItemForm.title}
            onChange={(e) =>
              setRunItemForm({ ...runItemForm, title: e.target.value })
            }
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="datetime-local"
              aria-label="Start time"
              required
              value={runItemForm.startAt}
              onChange={(e) =>
                setRunItemForm({ ...runItemForm, startAt: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
            />
            <input
              type="text"
              placeholder="Location"
              value={runItemForm.location}
              onChange={(e) =>
                setRunItemForm({ ...runItemForm, location: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
            />
          </div>
          <input
            type="text"
            placeholder="Setup requirements (optional)"
            value={runItemForm.setupRequirements}
            onChange={(e) =>
              setRunItemForm({
                ...runItemForm,
                setupRequirements: e.target.value,
              })
            }
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
          />
          <input
            type="text"
            placeholder="Contingency / Plan B (optional)"
            value={runItemForm.contingencyNotes}
            onChange={(e) =>
              setRunItemForm({
                ...runItemForm,
                contingencyNotes: e.target.value,
              })
            }
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRunItemModalOpen(false)}
              className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-rose-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Add cue
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={eventModalOpen}
        onClose={() => setEventModalOpen(false)}
        title="Add event"
      >
        <form onSubmit={handleCreateEvent} className="space-y-3">
          <input
            type="text"
            required
            placeholder="Event name"
            value={eventForm.name}
            onChange={(e) =>
              setEventForm({ ...eventForm, name: e.target.value })
            }
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="datetime-local"
              required
              value={eventForm.startAt}
              onChange={(e) =>
                setEventForm({ ...eventForm, startAt: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
            />
            <input
              type="text"
              required
              value={eventForm.timezone}
              onChange={(e) =>
                setEventForm({ ...eventForm, timezone: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2.5 py-2 text-xs"
            />
          </div>
          <input
            type="text"
            placeholder="Venue name"
            value={eventForm.venueName}
            onChange={(e) =>
              setEventForm({ ...eventForm, venueName: e.target.value })
            }
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEventModalOpen(false)}
              className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-rose-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Save event
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        title="Add task"
      >
        <form onSubmit={handleCreateTask} className="space-y-3">
          <input
            type="text"
            required
            autoFocus
            placeholder="Task title"
            value={taskForm.title}
            onChange={(e) =>
              setTaskForm({ ...taskForm, title: e.target.value })
            }
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            <select
              aria-label="Owner"
              value={taskForm.ownerUserId}
              onChange={(e) =>
                setTaskForm({ ...taskForm, ownerUserId: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2 py-2 text-xs"
            >
              <option value="">Unassigned</option>
              {snapshot.members
                .filter((m) => m.status === "active")
                .map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {m.userName}
                  </option>
                ))}
            </select>
            <input
              type="date"
              aria-label="Due date"
              value={taskForm.dueDate}
              onChange={(e) =>
                setTaskForm({ ...taskForm, dueDate: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-2 py-2 text-xs"
            />
            <select
              aria-label="Priority"
              value={taskForm.priority}
              onChange={(e) =>
                setTaskForm({
                  ...taskForm,
                  priority: e.target.value as typeof taskForm.priority,
                })
              }
              className="rounded-xl border border-stone-300 px-2 py-2 text-xs"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setTaskModalOpen(false)}
              className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-rose-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Save task
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={vendorModalOpen}
        onClose={() => setVendorModalOpen(false)}
        title="Add vendor"
      >
        <form onSubmit={handleCreateVendor} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              placeholder="Vendor name"
              value={vendorForm.name}
              onChange={(e) =>
                setVendorForm({ ...vendorForm, name: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <select
              aria-label="Category"
              value={vendorForm.category}
              onChange={(e) =>
                setVendorForm({
                  ...vendorForm,
                  category: e.target.value as typeof vendorForm.category,
                })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            >
              <option value="venue">Venue</option>
              <option value="catering">Catering</option>
              <option value="decor">Decor</option>
              <option value="photography">Photography</option>
              <option value="music">Music</option>
              <option value="transport">Transport</option>
              <option value="hospitality">Hospitality</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={0}
              placeholder="Planned amount (INR)"
              value={vendorForm.plannedAmountRupees}
              onChange={(e) =>
                setVendorForm({
                  ...vendorForm,
                  plannedAmountRupees: Number(e.target.value) || 0,
                })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={0}
              placeholder="Paid amount (INR)"
              value={vendorForm.paidAmountRupees}
              onChange={(e) =>
                setVendorForm({
                  ...vendorForm,
                  paidAmountRupees: Number(e.target.value) || 0,
                })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setVendorModalOpen(false)}
              className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-rose-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Save vendor
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
