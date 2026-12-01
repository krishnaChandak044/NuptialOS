import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  HelpCircle,
  XCircle,
} from "lucide-react";

type Tone = "confirmed" | "warning" | "urgent" | "neutral" | "info";

const TONE_STYLES: Record<Tone, string> = {
  confirmed: "bg-emerald-50 text-emerald-900 border-emerald-300",
  warning: "bg-amber-50 text-amber-900 border-amber-300",
  urgent: "bg-rose-50 text-rose-900 border-rose-300",
  neutral: "bg-stone-100 text-stone-800 border-stone-300",
  info: "bg-sky-50 text-sky-900 border-sky-300",
};

export function StatusBadge({
  tone,
  label,
}: {
  tone: Tone;
  label: string;
}) {
  const Icon =
    tone === "confirmed"
      ? CheckCircle2
      : tone === "warning"
      ? Clock
      : tone === "urgent"
      ? AlertTriangle
      : tone === "info"
      ? HelpCircle
      : XCircle;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${TONE_STYLES[tone]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function hotelStatusBadge(status: string, needsReconfirmation?: boolean) {
  if (needsReconfirmation || status === "changed") {
    return <StatusBadge tone="urgent" label="Hotel re-confirmation needed" />;
  }
  switch (status) {
    case "hotel_confirmed":
      return <StatusBadge tone="confirmed" label="Hotel confirmed" />;
    case "submitted":
      return <StatusBadge tone="warning" label="Sent to hotel · awaiting ref" />;
    case "not_submitted":
      return <StatusBadge tone="warning" label="Needs hotel confirmation" />;
    case "hotel_declined":
      return <StatusBadge tone="urgent" label="Hotel declined" />;
    default:
      return <StatusBadge tone="info" label="Confirmation unknown" />;
  }
}

export function assignmentStatusBadge(status: string) {
  switch (status) {
    case "assigned":
      return <StatusBadge tone="info" label="Room assigned (internal)" />;
    case "draft":
      return <StatusBadge tone="neutral" label="Draft option" />;
    case "released":
      return <StatusBadge tone="neutral" label="Released" />;
    case "cancelled":
      return <StatusBadge tone="neutral" label="Cancelled" />;
    default:
      return <StatusBadge tone="neutral" label={status} />;
  }
}
