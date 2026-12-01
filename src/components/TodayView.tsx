"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BedDouble,
  CalendarClock,
  CheckCircle2,
  MessageSquare,
  Plus,
  RotateCcw,
  Users,
} from "lucide-react";
import type { WorkspaceSnapshot } from "@/lib/workspace-data";
import { formatEventDateTime, formatShortDateRange } from "@/lib/dates";
import { StatusBadge } from "./StatusBadge";
import { canEditTasks, canUndoAudit } from "@/lib/permissions";

function MeterCard({
  label,
  value,
  total,
  sublabel,
  href,
  tone = "rose",
}: {
  label: string;
  value: number;
  total: number;
  sublabel: string;
  href: string;
  tone?: "rose" | "emerald" | "amber" | "sky";
}) {
  const pct = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  const barColor =
    tone === "emerald"
      ? "bg-emerald-600"
      : tone === "amber"
      ? "bg-amber-500"
      : tone === "sky"
      ? "bg-sky-600"
      : "bg-rose-800";

  return (
    <Link
      href={href}
      className="group rounded-2xl border border-stone-200 bg-white p-4 shadow-[0_1px_2px_rgb(28_25_23/0.04)] hover:border-stone-300 transition-all"
    >
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
          {label}
        </p>
        <span className="text-xs font-bold text-stone-700">{pct}%</span>
      </div>
      <p className="mt-1.5 text-2xl font-bold tracking-tight text-stone-900">
        {value}
        <span className="text-sm font-normal text-stone-500"> / {total}</span>
      </p>
      <div
        className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-stone-100"
        aria-hidden="true"
      >
        <div
          className={`h-full rounded-full ${barColor} transition-all`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-2 text-xs text-stone-600 group-hover:text-stone-900">
        {sublabel}
      </p>
    </Link>
  );
}

export function TodayView({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const canModifyTasks = canEditTasks(snapshot.membership.role);
  const canUndo = canUndoAudit(snapshot.membership.role);

  const openTasks = snapshot.tasks.filter(
    (t) => t.status !== "done" && t.status !== "cancelled"
  );
  const doneTasks = snapshot.tasks.filter((t) => t.status === "done");
  const activeAssignments = snapshot.assignments.filter(
    (a) => a.assignmentStatus === "assigned"
  );
  const confirmedRooms = activeAssignments.filter(
    (a) => a.hotelBookingStatus === "hotel_confirmed"
  ).length;
  const totalBlockRooms = snapshot.allocations.reduce(
    (sum, a) => sum + a.quantityTotal,
    0
  );

  const mainEvent =
    snapshot.events.find((e) => e.name.toLowerCase().includes("ceremony")) ??
    snapshot.events[0];
  const attendingMain = mainEvent
    ? snapshot.rsvps.filter(
        (r) => r.eventId === mainEvent.id && r.responseState === "attending"
      ).length
    : 0;

  const openComms = snapshot.communications.filter(
    (c) => c.status !== "closed" && c.status !== "response_received"
  );

  const completeTask = async (task: WorkspaceSnapshot["tasks"][number]) => {
    setBusyId(task.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: task.version,
          status: task.status === "done" ? "in_progress" : "done",
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setFeedback(d.error || "Could not update task.");
      } else {
        setFeedback(`Completed "${task.title}".`);
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const undoAudit = async (auditId: string) => {
    setBusyId(auditId);
    try {
      const res = await fetch(`/api/audit/${auditId}/undo`, {
        method: "POST",
      });
      if (res.ok) {
        setFeedback("Change undone.");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Today
          </h1>
          <p className="text-sm text-stone-600">
            {snapshot.workspace.weddingDate
              ? `Target date: ${snapshot.workspace.weddingDate} · `
              : ""}
            {snapshot.attention.length} item(s) need attention
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/guests?new=1"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Guest</span>
          </Link>
          <Link
            href="/rooms"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <BedDouble className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Rooms</span>
          </Link>
          <Link
            href="/messages"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Messages ({openComms.length})</span>
          </Link>
          <Link
            href="/plan?tab=tasks"
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-900 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-800"
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Plan &amp; Run Sheet</span>
          </Link>
        </div>
      </div>

      {feedback ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-950"
        >
          {feedback}
        </div>
      ) : null}

      <section
        aria-label="Wedding readiness overview"
        className="grid grid-cols-2 lg:grid-cols-4 gap-3"
      >
        <MeterCard
          label={mainEvent ? mainEvent.name : "RSVPs"}
          value={attendingMain}
          total={snapshot.guests.length}
          sublabel={`${snapshot.duplicatePairs.length} duplicate(s) to merge`}
          href="/guests"
          tone="rose"
        />
        <MeterCard
          label="Hotel confirmed"
          value={confirmedRooms}
          total={Math.max(activeAssignments.length, 1)}
          sublabel={`${activeAssignments.length} assigned · ${totalBlockRooms} block rooms`}
          href="/rooms"
          tone="emerald"
        />
        <MeterCard
          label="Tasks done"
          value={doneTasks.length}
          total={snapshot.tasks.length}
          sublabel={`${openTasks.length} remaining`}
          href="/plan?tab=tasks"
          tone="sky"
        />
        <MeterCard
          label="Run sheet ready"
          value={
            snapshot.scheduleItems.filter(
              (s) => s.status === "ready" || s.status === "completed"
            ).length
          }
          total={Math.max(snapshot.scheduleItems.length, 1)}
          sublabel={`${snapshot.incidents.filter((i) => i.status !== "resolved").length} open issue(s)`}
          href="/plan?tab=runsheet"
          tone="amber"
        />
      </section>

      <section aria-labelledby="attention-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2
            id="attention-heading"
            className="text-base font-bold text-stone-900 flex items-center gap-2"
          >
            <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
            <span>Action queue ({snapshot.attention.length})</span>
          </h2>
        </div>

        {snapshot.attention.length === 0 ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span>Everything is on track. No urgent blockers or conflicts.</span>
          </div>
        ) : (
          <ul className="grid gap-2.5 md:grid-cols-2">
            {snapshot.attention.map((item) => (
              <li
                key={item.id}
                className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-[0_1px_2px_rgb(28_25_23/0.04)] flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      tone={item.severity === "urgent" ? "urgent" : "warning"}
                      label={item.severity === "urgent" ? "Urgent" : "Review"}
                    />
                    {item.dueDate ? (
                      <span className="text-[11px] font-medium text-stone-500">
                        {item.dueDate}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-sm font-semibold text-stone-900 truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-stone-600 truncate">
                    {item.ownerName} · {item.detail}
                  </p>
                </div>

                <Link
                  href={item.href}
                  className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-stone-900 px-3 py-2 text-xs font-semibold text-white hover:bg-stone-800"
                >
                  <span>{item.actionLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section
          aria-labelledby="due-tasks-heading"
          className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2
              id="due-tasks-heading"
              className="text-sm font-bold uppercase tracking-wide text-stone-600"
            >
              Open tasks
            </h2>
            <Link
              href="/plan?tab=tasks"
              className="text-xs font-semibold text-rose-900 hover:underline"
            >
              Manage all
            </Link>
          </div>
          {openTasks.length === 0 ? (
            <p className="text-sm text-stone-600">No open tasks.</p>
          ) : (
            <ul className="divide-y divide-stone-100">
              {openTasks.slice(0, 5).map((t) => (
                <li
                  key={t.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-900 truncate">
                      {t.title}
                    </p>
                    <p className="text-xs text-stone-500">
                      {t.ownerName || "Unassigned"} · {t.dueDate || "No date"}
                    </p>
                  </div>
                  {canModifyTasks ? (
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => void completeTask(t)}
                      className="shrink-0 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-800 hover:bg-emerald-50 hover:border-emerald-300"
                    >
                      {busyId === t.id ? "…" : "Done ✓"}
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="upcoming-heading"
          className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h2
              id="upcoming-heading"
              className="text-sm font-bold uppercase tracking-wide text-stone-600 flex items-center gap-1.5"
            >
              <CalendarClock className="h-4 w-4 text-rose-900" aria-hidden="true" />
              <span>Schedule &amp; Arrivals</span>
            </h2>
            <Link
              href="/plan?tab=runsheet"
              className="text-xs font-semibold text-rose-900 hover:underline"
            >
              Run sheet
            </Link>
          </div>
          <ul className="divide-y divide-stone-100">
            {snapshot.events.slice(0, 4).map((evt) => (
              <li
                key={evt.id}
                className="py-2 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-stone-900 truncate">
                    {evt.name}
                  </p>
                  <p className="text-stone-500 truncate">
                    {evt.venueName || "Venue TBD"}
                  </p>
                </div>
                <span className="shrink-0 rounded-lg bg-stone-100 px-2 py-1 font-medium text-stone-700">
                  {formatEventDateTime(evt.startAt, evt.timezone)}
                </span>
              </li>
            ))}
          </ul>
          <div className="pt-2 border-t border-stone-100 flex flex-wrap gap-1.5">
            {activeAssignments.slice(0, 4).map((a) => (
              <Link
                key={a.id}
                href="/rooms"
                className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs text-stone-700 hover:bg-stone-100"
              >
                <strong>{a.guestNames[0] || a.label}</strong> ·{" "}
                {formatShortDateRange(a.checkInDate, a.checkOutDate)}
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section
        aria-labelledby="recent-changes-heading"
        className="rounded-2xl border border-stone-200 bg-white p-4 space-y-2"
      >
        <div className="flex items-center justify-between">
          <h2
            id="recent-changes-heading"
            className="text-sm font-bold uppercase tracking-wide text-stone-600"
          >
            Recent activity
          </h2>
          <Link
            href="/more#audit"
            className="text-xs font-semibold text-rose-900 hover:underline"
          >
            History
          </Link>
        </div>
        <ul className="divide-y divide-stone-100">
          {snapshot.auditEvents.slice(0, 4).map((evt) => (
            <li
              key={evt.id}
              className="py-2 flex items-center justify-between gap-2 text-xs"
            >
              <p className="text-stone-800 truncate">
                <strong className="text-stone-900">{evt.actorName}</strong> ·{" "}
                {evt.summary}
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-stone-400">
                  {evt.createdAt.slice(11, 16)} UTC
                </span>
                {canUndo && evt.reversible && !evt.undoneAt ? (
                  <button
                    type="button"
                    disabled={busyId === evt.id}
                    onClick={() => void undoAudit(evt.id)}
                    className="inline-flex items-center gap-1 rounded border border-stone-300 px-2 py-1 font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Undo</span>
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
