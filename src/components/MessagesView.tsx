"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  MessageSquare,
  Phone,
  Plus,
  Send,
} from "lucide-react";
import type { WorkspaceSnapshot } from "@/lib/workspace-data";
import { canEditComms } from "@/lib/permissions";
import { ModalDialog } from "./ModalDialog";
import { StatusBadge } from "./StatusBadge";

const TEMPLATES = [
  {
    id: "rsvp",
    name: "RSVP Reminder",
    channel: "whatsapp" as const,
    body: "Namaste {{name}}, we are finalizing seating and meals for Meera & Rohan's wedding ({{dates}}). Please confirm which events you will attend.",
  },
  {
    id: "hotel",
    name: "Hotel Confirmation & Ref",
    channel: "whatsapp" as const,
    body: "Namaste {{name}}, your stay at {{property}} ({{dates}}) is confirmed under ref {{room_ref}}. Reply here once you share your flight/train arrival time.",
  },
  {
    id: "schedule",
    name: "Schedule Update Alert",
    channel: "whatsapp" as const,
    body: "Update for {{name}}: Please note the updated timing on our wedding schedule at {{property}}. Reach out to our coordinator team for shuttle pickup.",
  },
];

export function MessagesView({ snapshot }: { snapshot: WorkspaceSnapshot }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedGuestId = searchParams.get("guest");

  const [tab, setTab] = useState<"queue" | "composer">(
    preselectedGuestId ? "composer" : "queue"
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [queueFilter, setQueueFilter] = useState<"open" | "all">("open");

  const [segment, setSegment] = useState<
    "all" | "pending_rsvp" | "hotel_confirmed" | "needs_room" | "single"
  >(preselectedGuestId ? "single" : "hotel_confirmed");
  const [singleGuestId, setSingleGuestId] = useState(
    preselectedGuestId || snapshot.guests[0]?.id || ""
  );
  const [templateId, setTemplateId] = useState(TEMPLATES[1].id);
  const [draftText, setDraftText] = useState(TEMPLATES[1].body);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    guestId: snapshot.guests[0]?.id || "",
    channel: "phone" as "whatsapp" | "phone" | "sms" | "email",
    purpose: "",
    dueDate: "2026-12-02",
    nextAction: "",
  });

  const canEdit = canEditComms(snapshot.membership.role);
  const canSeeContacts = snapshot.membership.canViewContactDetails;

  const assignmentsByGuest = useMemo(() => {
    const map = new Map<string, WorkspaceSnapshot["assignments"][number]>();
    for (const a of snapshot.assignments) {
      if (a.assignmentStatus === "assigned") {
        for (const gid of a.guestIds) map.set(gid, a);
      }
    }
    return map;
  }, [snapshot.assignments]);

  const filteredQueue = useMemo(() => {
    return snapshot.communications.filter((c) => {
      if (queueFilter === "open") {
        return c.status !== "closed";
      }
      return true;
    });
  }, [snapshot.communications, queueFilter]);

  const targetGuests = useMemo(() => {
    if (segment === "single") {
      return snapshot.guests.filter((g) => g.id === singleGuestId);
    }
    if (segment === "hotel_confirmed") {
      return snapshot.guests.filter(
        (g) => assignmentsByGuest.get(g.id)?.hotelBookingStatus === "hotel_confirmed"
      );
    }
    if (segment === "needs_room") {
      return snapshot.guests.filter(
        (g) => g.accommodationNeeded && !assignmentsByGuest.has(g.id)
      );
    }
    if (segment === "pending_rsvp") {
      return snapshot.guests.filter((g) => {
        const rs = snapshot.rsvps.filter((r) => r.guestId === g.id);
        return rs.length === 0 || rs.some((r) => r.responseState === "pending");
      });
    }
    return snapshot.guests;
  }, [segment, singleGuestId, snapshot.guests, snapshot.rsvps, assignmentsByGuest]);

  const { includedRecipients, excludedRecipients } = useMemo(() => {
    const included: Array<{
      guest: WorkspaceSnapshot["guests"][number];
      rendered: string;
    }> = [];
    const excluded: Array<{ name: string; reason: string }> = [];

    for (const g of targetGuests) {
      if (!canSeeContacts) {
        excluded.push({
          name: g.displayName,
          reason: "Contact details restricted for your role",
        });
        continue;
      }
      if (!g.phone && !g.email) {
        excluded.push({ name: g.displayName, reason: "Missing phone & email" });
        continue;
      }
      const asg = assignmentsByGuest.get(g.id);
      if (draftText.includes("{{room_ref}}") && !asg?.confirmationReference) {
        excluded.push({
          name: g.displayName,
          reason: "Missing hotel confirmation reference ({{room_ref}})",
        });
        continue;
      }
      const rendered = draftText
        .replaceAll("{{name}}", g.preferredName || g.displayName)
        .replaceAll("{{property}}", asg?.propertyName || "the wedding hotel")
        .replaceAll("{{room_ref}}", asg?.confirmationReference || "Pending")
        .replaceAll(
          "{{dates}}",
          g.arrivalDate && g.departureDate
            ? `${g.arrivalDate} to ${g.departureDate}`
            : "the wedding dates"
        );
      included.push({ guest: g, rendered });
    }
    return { includedRecipients: included, excludedRecipients: excluded };
  }, [targetGuests, canSeeContacts, assignmentsByGuest, draftText]);

  const logOutcome = async (
    comm: WorkspaceSnapshot["communications"][number],
    outcome: "reached" | "voicemail" | "no_answer" | "wrong_number" | "sent",
    status: "sent_or_called" | "follow_up_due" | "closed"
  ) => {
    const res = await fetch(`/api/communications/${comm.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: comm.version, outcome, status }),
    });
    if (res.ok) {
      setFeedback(`Logged "${outcome.replace("_", " ")}" for ${comm.guestName || comm.purpose}.`);
      router.refresh();
    }
  };

  const handleQueueDrafts = async () => {
    if (!reviewConfirmed || includedRecipients.length === 0) return;
    for (const item of includedRecipients) {
      await fetch("/api/communications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guestId: item.guest.id,
          channel: item.guest.preferredChannel,
          purpose:
            TEMPLATES.find((t) => t.id === templateId)?.name || "Guest update",
          templateName: TEMPLATES.find((t) => t.id === templateId)?.name,
          messageDraft: item.rendered,
          status: "ready",
          outcome: "pending",
          dueDate: "2026-12-02",
        }),
      });
    }
    setReviewConfirmed(false);
    setTab("queue");
    setFeedback(`Queued ${includedRecipients.length} reviewed draft(s).`);
    router.refresh();
  };

  const handleAddCall = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/communications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...addForm,
        guestId: addForm.guestId || null,
        status: "follow_up_due",
      }),
    });
    if (res.ok) {
      setAddModalOpen(false);
      setAddForm({
        guestId: snapshot.guests[0]?.id || "",
        channel: "phone",
        purpose: "",
        dueDate: "2026-12-02",
        nextAction: "",
      });
      setFeedback("Added to call & follow-up queue.");
      router.refresh();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Messages &amp; Calls
          </h1>
          <p className="text-sm text-stone-600">
            Call queue with outcome logging and human-reviewed message drafts.
          </p>
        </div>
        {canEdit ? (
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add follow-up</span>
          </button>
        ) : null}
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

      <div role="tablist" aria-label="Communications views" className="tablist-scroll">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "queue"}
          onClick={() => setTab("queue")}
        >
          Call &amp; Draft Queue ({filteredQueue.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "composer"}
          onClick={() => setTab("composer")}
        >
          Template Composer &amp; Safety Check
        </button>
      </div>

      {tab === "queue" ? (
        <div className="space-y-3">
          <div className="flex gap-1.5">
            {(
              [
                ["open", "Active queue"],
                ["all", "All history"],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                aria-pressed={queueFilter === k}
                onClick={() => setQueueFilter(k)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                  queueFilter === k
                    ? "border-rose-900 bg-rose-900 text-white"
                    : "border-stone-300 bg-white text-stone-700"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {filteredQueue.map((c) => (
              <article
                key={c.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold text-stone-900 text-sm">
                      {c.guestName || "General outreach"}
                    </h2>
                    <p className="text-xs text-stone-600">{c.purpose}</p>
                  </div>
                  <StatusBadge
                    tone={
                      c.status === "closed"
                        ? "confirmed"
                        : c.status === "follow_up_due"
                        ? "urgent"
                        : "warning"
                    }
                    label={c.status.replaceAll("_", " ")}
                  />
                </div>

                {c.messageDraft ? (
                  <p className="rounded-xl bg-stone-50 border border-stone-200 p-2.5 text-xs text-stone-700">
                    {c.messageDraft}
                  </p>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
                  <span>
                    Channel: <strong className="uppercase">{c.channel}</strong>{" "}
                    · Owner: {c.ownerName || "Unassigned"}
                  </span>
                  <span>
                    Outcome:{" "}
                    <strong className="capitalize">
                      {c.outcome.replace("_", " ")}
                    </strong>
                  </span>
                </div>

                {canEdit ? (
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-stone-100">
                    {canSeeContacts && c.guestPhone ? (
                      <a
                        href={`tel:${c.guestPhone.replace(/\s+/g, "")}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-stone-900 px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        <Phone className="h-3 w-3" aria-hidden="true" />
                        <span>Call</span>
                      </a>
                    ) : null}
                    {c.messageDraft ? (
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(c.messageDraft || "");
                          setFeedback("Draft copied to clipboard.");
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold text-stone-800"
                      >
                        <Copy className="h-3 w-3" aria-hidden="true" />
                        <span>Copy</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void logOutcome(c, "reached", "closed")}
                      className="rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-900"
                    >
                      Reached ✓
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void logOutcome(c, "voicemail", "follow_up_due")
                      }
                      className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold text-stone-700"
                    >
                      Voicemail
                    </button>
                    <button
                      type="button"
                      onClick={() => void logOutcome(c, "sent", "closed")}
                      className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold text-stone-700"
                    >
                      Mark sent
                    </button>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <section className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wide text-stone-600">
              1. Segment &amp; Template
            </h2>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label htmlFor="cmp-seg" className="text-xs font-semibold">
                  Recipient segment
                </label>
                <select
                  id="cmp-seg"
                  value={segment}
                  onChange={(e) => {
                    setSegment(e.target.value as typeof segment);
                    setReviewConfirmed(false);
                  }}
                  className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
                >
                  <option value="hotel_confirmed">Hotel-confirmed guests</option>
                  <option value="pending_rsvp">Pending RSVP guests</option>
                  <option value="needs_room">Unassigned room guests</option>
                  <option value="all">All active guests</option>
                  <option value="single">Single guest</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="cmp-tpl" className="text-xs font-semibold">
                  Template
                </label>
                <select
                  id="cmp-tpl"
                  value={templateId}
                  onChange={(e) => {
                    const tpl = TEMPLATES.find((t) => t.id === e.target.value);
                    setTemplateId(e.target.value);
                    if (tpl) setDraftText(tpl.body);
                    setReviewConfirmed(false);
                  }}
                  className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
                >
                  {TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {segment === "single" ? (
              <select
                aria-label="Select guest"
                value={singleGuestId}
                onChange={(e) => setSingleGuestId(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
              >
                {snapshot.guests.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.displayName}
                  </option>
                ))}
              </select>
            ) : null}

            <div className="flex flex-col gap-1">
              <label htmlFor="cmp-body" className="text-xs font-semibold">
                Editable message (Placeholders: {"{{name}}"}, {"{{property}}"},{" "}
                {"{{room_ref}}"}, {"{{dates}}"})
              </label>
              <textarea
                id="cmp-body"
                rows={4}
                value={draftText}
                onChange={(e) => {
                  setDraftText(e.target.value);
                  setReviewConfirmed(false);
                }}
                className="rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            {excludedRecipients.length > 0 ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 space-y-1 text-xs">
                <p className="font-semibold text-amber-950 flex items-center gap-1.5">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {excludedRecipients.length} excluded due to missing data or
                    permissions:
                  </span>
                </p>
                <ul className="list-disc pl-4 text-amber-900">
                  {excludedRecipients.slice(0, 5).map((ex, idx) => (
                    <li key={idx}>
                      <strong>{ex.name}</strong> — {ex.reason}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold uppercase tracking-wide text-stone-600">
                2. Review Recipients ({includedRecipients.length})
              </h2>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Live canonical preview
              </span>
            </div>

            <ul className="divide-y divide-stone-100 max-h-64 overflow-y-auto">
              {includedRecipients.length === 0 ? (
                <li className="py-6 text-center text-xs text-stone-500">
                  No eligible recipients for this template/segment.
                </li>
              ) : (
                includedRecipients.map((r) => (
                  <li key={r.guest.id} className="py-2.5 space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <strong className="text-stone-900">
                        {r.guest.displayName}
                      </strong>
                      {r.guest.phone ? (
                        <a
                          href={`https://wa.me/${r.guest.phone.replace(/\D/g, "")}?text=${encodeURIComponent(r.rendered)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-rose-900 font-semibold hover:underline"
                        >
                          <MessageSquare className="h-3 w-3" aria-hidden="true" />
                          <span>Open WhatsApp</span>
                        </a>
                      ) : null}
                    </div>
                    <p className="text-stone-600">{r.rendered}</p>
                  </li>
                ))
              )}
            </ul>

            {canEdit && includedRecipients.length > 0 ? (
              <div className="pt-2 border-t border-stone-100 space-y-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-800">
                  <input
                    type="checkbox"
                    checked={reviewConfirmed}
                    onChange={(e) => setReviewConfirmed(e.target.checked)}
                  />
                  <span>
                    I reviewed all {includedRecipients.length} recipient(s) and
                    rendered message text.
                  </span>
                </label>
                <button
                  type="button"
                  disabled={!reviewConfirmed}
                  onClick={() => void handleQueueDrafts()}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-rose-900 px-4 py-2.5 text-xs font-semibold text-white disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Queue {includedRecipients.length} reviewed draft(s)
                  </span>
                </button>
              </div>
            ) : null}
          </section>
        </div>
      )}

      <ModalDialog
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add call or follow-up"
      >
        <form onSubmit={handleAddCall} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Guest"
              value={addForm.guestId}
              onChange={(e) =>
                setAddForm({ ...addForm, guestId: e.target.value })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            >
              {snapshot.guests.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.displayName}
                </option>
              ))}
            </select>
            <select
              aria-label="Channel"
              value={addForm.channel}
              onChange={(e) =>
                setAddForm({
                  ...addForm,
                  channel: e.target.value as typeof addForm.channel,
                })
              }
              className="rounded-xl border border-stone-300 px-3 py-2 text-xs"
            >
              <option value="phone">Phone call</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">SMS</option>
              <option value="email">Email</option>
            </select>
          </div>
          <input
            type="text"
            required
            placeholder="Purpose (e.g., Confirm flight arrival time)"
            value={addForm.purpose}
            onChange={(e) =>
              setAddForm({ ...addForm, purpose: e.target.value })
            }
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            type="date"
            aria-label="Due date"
            value={addForm.dueDate}
            onChange={(e) =>
              setAddForm({ ...addForm, dueDate: e.target.value })
            }
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-xs"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="rounded-xl border border-stone-300 px-3.5 py-2 text-xs font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-rose-900 px-4 py-2 text-xs font-semibold text-white"
            >
              Add to queue
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
