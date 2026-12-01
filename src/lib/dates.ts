/**
 * Date-only (YYYY-MM-DD) and timezone-aware timestamp utilities.
 * Stay dates are treated as location-agnostic calendar dates to avoid UTC shift bugs.
 */

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidIsoDate(value: string | null | undefined): value is string {
  if (!value || !ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

/**
 * Hotel stays use half-open intervals [checkIn, checkOut).
 * Checking out on 2026-12-12 and another guest checking in on 2026-12-12 do NOT overlap.
 */
export function stayDatesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  return startA < endB && startB < endA;
}

export function stayNights(checkIn: string, checkOut: string): number {
  if (!isValidIsoDate(checkIn) || !isValidIsoDate(checkOut)) return 0;
  const [y1, m1, d1] = checkIn.split("-").map(Number);
  const [y2, m2, d2] = checkOut.split("-").map(Number);
  const t1 = Date.UTC(y1, m1 - 1, d1);
  const t2 = Date.UTC(y2, m2 - 1, d2);
  return Math.max(0, Math.round((t2 - t1) / 86_400_000));
}

export function enumerateStayNights(checkIn: string, checkOut: string): string[] {
  const nights: string[] = [];
  const count = stayNights(checkIn, checkOut);
  if (count <= 0) return nights;
  const [y, m, d] = checkIn.split("-").map(Number);
  for (let i = 0; i < count; i++) {
    const dt = new Date(Date.UTC(y, m - 1, d + i));
    nights.push(dt.toISOString().slice(0, 10));
  }
  return nights;
}

export function formatIsoDate(
  dateStr: string | null | undefined,
  locale = "en-US"
): string {
  if (!dateStr || !isValidIsoDate(dateStr)) return "Not set";
  const [y, m, d] = dateStr.split("-").map(Number);
  // Format noon UTC in UTC timezone so calendar day never drifts across timezones
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(dt);
}

export function formatShortDateRange(
  start: string | null | undefined,
  end: string | null | undefined,
  locale = "en-US"
): string {
  if (!start || !end) return "Dates pending";
  if (!isValidIsoDate(start) || !isValidIsoDate(end)) return `${start} – ${end}`;
  const [y1, m1, d1] = start.split("-").map(Number);
  const [y2, m2, d2] = end.split("-").map(Number);
  const dt1 = new Date(Date.UTC(y1, m1 - 1, d1, 12, 0, 0));
  const dt2 = new Date(Date.UTC(y2, m2 - 1, d2, 12, 0, 0));
  const f1 = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(dt1);
  const f2 = new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: y1 !== y2 ? "numeric" : undefined,
    timeZone: "UTC",
  }).format(dt2);
  return `${f1} – ${f2}`;
}

export function formatEventDateTime(
  isoTimestamp: string,
  timeZone: string,
  locale = "en-US"
): string {
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return isoTimestamp;
  try {
    return new Intl.DateTimeFormat(locale, {
      weekday: "short",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone,
      timeZoneName: "short",
    }).format(dt);
  } catch {
    return new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(dt);
  }
}

export function todayIsoDate(timeZone = "UTC"): string {
  try {
    // en-CA yields YYYY-MM-DD reliably
    return new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone,
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}
