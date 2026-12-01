"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertTriangle,
  Download,
  History,
  Plus,
  Printer,
  RotateCcw,
  Shield,
  Smartphone,
  UserPlus,
} from "lucide-react";
import type { WorkspaceSnapshot } from "@/lib/workspace-data";
import {
  ROLE_LABELS,
  WorkspaceRole,
  canEditIncidents,
  canManageMembers,
  canUndoAudit,
} from "@/lib/permissions";
import { StatusBadge } from "./StatusBadge";

export function MoreView({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [inviteForm, setInviteForm] = useState({
    name: "",
    email: "",
    role: "family_coordinator" as WorkspaceRole,
  });
  const [incidentForm, setIncidentForm] = useState({
    title: "",
    severity: "medium" as "low" | "medium" | "high" | "critical",
    description: "",
  });

  const isLead = canManageMembers(snapshot.membership.role);
  const canUndo = canUndoAudit(snapshot.membership.role);
  const canLogIncidents = canEditIncidents(snapshot.membership.role);

  const handleLogIncident = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/incidents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(incidentForm),
    });
    if (res.ok) {
      setIncidentForm({ title: "", severity: "medium", description: "" });
      setFeedback("Day-of issue logged and escalated.");
      router.refresh();
    }
  };

  const handleIncidentStatus = async (
    inc: WorkspaceSnapshot["incidents"][number],
    status: "open" | "in_progress" | "resolved"
  ) => {
    const res = await fetch(`/api/incidents/${inc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: inc.version, status }),
    });
    if (res.ok) {
      setFeedback(`Issue "${inc.title}" → ${status.replace("_", " ")}.`);
      router.refresh();
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/members", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(inviteForm),
    });
    const d = await res.json();
    if (!res.ok) {
      setFeedback(d.error || "Could not add member.");
    } else {
      setInviteForm({ name: "", email: "", role: "family_coordinator" });
      setFeedback("Team member added.");
      router.refresh();
    }
  };

  const handleMemberAction = async (
    membershipId: string,
    payload: Record<string, unknown>
  ) => {
    const res = await fetch(`/api/members/${membershipId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setFeedback("Member access updated.");
      router.refresh();
    }
  };

  const handleUndo = async (auditId: string) => {
    const res = await fetch(`/api/audit/${auditId}/undo`, { method: "POST" });
    if (res.ok) {
      setFeedback("Restored previous state.");
      router.refresh();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          More: Issues, Exports &amp; Access
        </h1>
        <p className="text-sm text-stone-600">
          Live issue tracker, exports, team permissions, audit undo, and install
          guide.
        </p>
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

      {/* Day-of Issues / Escalation */}
      <section
        id="incidents"
        aria-labelledby="incidents-heading"
        className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4"
      >
        <h2
          id="incidents-heading"
          className="text-base font-semibold text-stone-900 flex items-center gap-2"
        >
          <AlertTriangle className="h-4 w-4 text-amber-600" aria-hidden="true" />
          <span>
            Live Issues &amp; Escalations (
            {snapshot.incidents.filter((i) => i.status !== "resolved").length}{" "}
            open)
          </span>
        </h2>

        <ul className="divide-y divide-stone-100">
          {snapshot.incidents.map((inc) => (
            <li
              key={inc.id}
              className="py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    tone={
                      inc.status === "resolved"
                        ? "confirmed"
                        : inc.severity === "critical" || inc.severity === "high"
                        ? "urgent"
                        : "warning"
                    }
                    label={`${inc.severity} · ${inc.status.replace("_", " ")}`}
                  />
                  <strong className="text-sm text-stone-900">{inc.title}</strong>
                </div>
                <p className="text-xs text-stone-600">
                  Owner: {inc.ownerName || "Unassigned"}
                  {inc.description ? ` · ${inc.description}` : ""}
                </p>
              </div>
              {canLogIncidents && inc.status !== "resolved" ? (
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => void handleIncidentStatus(inc, "resolved")}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Resolve ✓
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>

        {canLogIncidents ? (
          <form
            onSubmit={handleLogIncident}
            className="pt-3 border-t border-stone-100 grid sm:grid-cols-4 gap-2 items-end"
          >
            <input
              type="text"
              required
              aria-label="Issue title"
              placeholder="Log new day-of issue…"
              value={incidentForm.title}
              onChange={(e) =>
                setIncidentForm({ ...incidentForm, title: e.target.value })
              }
              className="sm:col-span-2 rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <select
              aria-label="Severity"
              value={incidentForm.severity}
              onChange={(e) =>
                setIncidentForm({
                  ...incidentForm,
                  severity: e.target.value as typeof incidentForm.severity,
                })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-stone-900 px-3 py-2.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Log issue</span>
            </button>
          </form>
        ) : null}
      </section>

      {/* Exports & Contingency Print */}
      <section
        aria-labelledby="exports-heading"
        className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="exports-heading"
            className="text-base font-semibold text-stone-900 flex items-center gap-2"
          >
            <Download className="h-4 w-4 text-rose-900" aria-hidden="true" />
            <span>Exports &amp; Printable Fallback</span>
          </h2>
          <button
            type="button"
            onClick={() => window.print()}
            className="no-print inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print page</span>
          </button>
        </div>

        {snapshot.membership.canExportData ? (
          <div className="flex flex-wrap gap-2">
            <a
              href="/api/exports?kind=guests"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Guests CSV</span>
            </a>
            {snapshot.membership.canViewContactDetails ? (
              <a
                href="/api/exports?kind=guests&includeContacts=true"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Guests + Contacts CSV</span>
              </a>
            ) : null}
            <a
              href="/api/exports?kind=hotel_handoff"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hotel Handoff CSV</span>
            </a>
            <a
              href="/api/exports?kind=arrivals"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Arrivals CSV</span>
            </a>
            <a
              href="/api/exports?kind=tasks"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tasks CSV</span>
            </a>
          </div>
        ) : (
          <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
            Exports are disabled for {ROLE_LABELS[snapshot.membership.role]}.
          </p>
        )}
      </section>

      {/* Team & Role Permissions */}
      <section
        aria-labelledby="team-heading"
        className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4"
      >
        <h2
          id="team-heading"
          className="text-base font-semibold text-stone-900 flex items-center gap-2"
        >
          <Shield className="h-4 w-4 text-rose-900" aria-hidden="true" />
          <span>Team Access &amp; Least-Privilege Roles</span>
        </h2>

        <ul className="divide-y divide-stone-100">
          {snapshot.members.map((m) => (
            <li
              key={m.id}
              className="py-2.5 flex flex-wrap items-center justify-between gap-2"
            >
              <div>
                <p className="text-sm font-semibold text-stone-900">
                  {m.userName}
                  {m.userEmail ? (
                    <span className="font-normal text-stone-500 text-xs">
                      {" "}
                      ({m.userEmail})
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-stone-600">
                  {ROLE_LABELS[m.role as WorkspaceRole]} · Contacts:{" "}
                  {m.canViewContactDetails ? "Yes" : "No"} · Notes:{" "}
                  {m.canViewSensitiveNotes ? "Yes" : "No"} · Rates:{" "}
                  {m.canViewRoomRates ? "Yes" : "No"}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge
                  tone={m.status === "active" ? "confirmed" : "urgent"}
                  label={m.status}
                />
                {isLead && m.userId !== snapshot.currentUser.id ? (
                  <button
                    type="button"
                    onClick={() =>
                      void handleMemberAction(m.id, {
                        status: m.status === "active" ? "revoked" : "active",
                      })
                    }
                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-800"
                  >
                    {m.status === "active" ? "Revoke" : "Restore"}
                  </button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>

        {isLead ? (
          <form
            onSubmit={handleInvite}
            className="pt-3 border-t border-stone-200 grid sm:grid-cols-4 gap-2 items-end"
          >
            <input
              type="text"
              required
              aria-label="Member name"
              placeholder="Name"
              value={inviteForm.name}
              onChange={(e) =>
                setInviteForm({ ...inviteForm, name: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <input
              type="email"
              required
              aria-label="Member email"
              placeholder="Email"
              value={inviteForm.email}
              onChange={(e) =>
                setInviteForm({ ...inviteForm, email: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            />
            <select
              aria-label="Member role"
              value={inviteForm.role}
              onChange={(e) =>
                setInviteForm({
                  ...inviteForm,
                  role: e.target.value as WorkspaceRole,
                })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            >
              {Object.entries(ROLE_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-rose-900 px-3 py-2.5 text-xs font-semibold text-white"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add member</span>
            </button>
          </form>
        ) : null}
      </section>

      {/* PWA Install Guide */}
      <section
        aria-labelledby="pwa-heading"
        className="rounded-2xl border border-stone-200 bg-white p-5 space-y-2"
      >
        <h2
          id="pwa-heading"
          className="text-base font-semibold text-stone-900 flex items-center gap-2"
        >
          <Smartphone className="h-4 w-4 text-rose-900" aria-hidden="true" />
          <span>Install as Phone App</span>
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 text-xs text-stone-700">
          <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
            <strong>iPhone / iPad (Safari):</strong> Share → Add to Home Screen.
          </div>
          <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
            <strong>Android (Chrome):</strong> Menu (⋮) → Install app.
          </div>
        </div>
      </section>

      {/* Audit History */}
      <section
        id="audit"
        aria-labelledby="audit-heading"
        className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3"
      >
        <h2
          id="audit-heading"
          className="text-base font-semibold text-stone-900 flex items-center gap-2"
        >
          <History className="h-4 w-4 text-rose-900" aria-hidden="true" />
          <span>Audit History</span>
        </h2>
        <ul className="divide-y divide-stone-100">
          {snapshot.auditEvents.map((evt) => (
            <li
              key={evt.id}
              className="py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <p className="text-stone-800">
                <strong>{evt.actorName}</strong> · {evt.summary}{" "}
                <span className="text-stone-400">
                  ({evt.createdAt.slice(0, 16).replace("T", " ")} UTC)
                </span>
              </p>
              {canUndo && evt.reversible && !evt.undoneAt ? (
                <button
                  type="button"
                  onClick={() => void handleUndo(evt.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-semibold text-stone-700"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Undo</span>
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
