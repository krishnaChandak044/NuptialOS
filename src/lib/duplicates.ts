/**
 * Likely-duplicate guest detection helpers.
 * Never treats name or phone as an ID; flags likely matches for safe review/merge.
 */

export function normalizeName(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizePhone(phone: string | null | undefined): string {
  if (!phone) return "";
  return phone.replace(/\D/g, "").slice(-10);
}

export function normalizeEmail(email: string | null | undefined): string {
  return (email || "").trim().toLowerCase();
}

export interface GuestCandidate {
  id: string;
  displayName: string;
  phone: string | null;
  email: string | null;
}

export interface DuplicateMatch {
  guestId: string;
  displayName: string;
  reasons: string[];
}

export function findPotentialDuplicates(
  target: {
    id?: string;
    displayName: string;
    phone?: string | null;
    email?: string | null;
  },
  existing: GuestCandidate[]
): DuplicateMatch[] {
  const targetName = normalizeName(target.displayName);
  const targetPhone = normalizePhone(target.phone);
  const targetEmail = normalizeEmail(target.email);
  const targetTokens = new Set(targetName.split(" ").filter(Boolean));

  const matches: DuplicateMatch[] = [];

  for (const g of existing) {
    if (target.id && g.id === target.id) continue;
    const reasons: string[] = [];

    const gName = normalizeName(g.displayName);
    const gPhone = normalizePhone(g.phone);
    const gEmail = normalizeEmail(g.email);

    if (targetName && gName === targetName) {
      reasons.push("Exact name match");
    } else if (targetName && gName) {
      const gTokens = gName.split(" ").filter(Boolean);
      const shared = gTokens.filter((t) => targetTokens.has(t));
      if (
        shared.length >= 2 ||
        (shared.length === 1 &&
          targetTokens.size >= 2 &&
          gTokens.length >= 2 &&
          (gName.includes(targetName) || targetName.includes(gName)))
      ) {
        reasons.push("Similar name");
      }
    }

    if (targetPhone && targetPhone.length >= 7 && gPhone === targetPhone) {
      reasons.push("Matching phone number");
    }

    if (targetEmail && gEmail && gEmail === targetEmail) {
      reasons.push("Matching email");
    }

    if (reasons.length > 0) {
      matches.push({
        guestId: g.id,
        displayName: g.displayName,
        reasons,
      });
    }
  }

  return matches;
}
