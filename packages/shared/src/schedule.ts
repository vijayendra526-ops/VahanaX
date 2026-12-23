import type { Language } from "./types";

/** "Wed, 24 Dec · 9:00 AM" (Telugu locale in te mode). */
export function formatScheduledAt(iso: string, lang: Language): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const loc = lang === "te" ? "te-IN" : "en-IN";
  const date = d.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" });
  const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
  return `${date} · ${time}`;
}

/** Next 7 days (today first) at local midnight. */
export function scheduleDays(): Date[] {
  const out: Date[] = [];
  const now = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    out.push(d);
  }
  return out;
}

/** Hourly pickup slots, 6 AM to 9 PM. */
export const SCHEDULE_HOURS = [6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21];

export function slotLabel(hour: number): string {
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:00 ${hour < 12 ? "AM" : "PM"}`;
}

/** Default schedule: tomorrow 9 AM. */
export function defaultScheduledAt(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  return d.toISOString();
}

/**
 * Driver visibility: book-now always; scheduled only from 2 hours before
 * pickup until 30 minutes after it (past-due requests stop being offered,
 * with a short grace so a just-due trip is not stranded unaccepted).
 */
export function isRequestVisibleNow(scheduledAt?: string | null, now = Date.now()): boolean {
  if (!scheduledAt) return true;
  const t = new Date(scheduledAt).getTime();
  if (Number.isNaN(t)) return true;
  return t <= now + 2 * 60 * 60 * 1000 && t >= now - 30 * 60 * 1000;
}

/** Book-now requests stay open 5 minutes; scheduled ones until 30 min
 *  after pickup (same grace as the visibility window). */
export const REQUEST_TIMEOUT_MS = 5 * 60 * 1000;
export function requestExpiresAt(input: {
  createdAt?: string | null; updatedAt?: string | null;
  scheduledAt?: string | null; expiresAt?: string | null;
}): string | undefined {
  if (input.expiresAt) return input.expiresAt;
  if (input.scheduledAt) {
    const t = new Date(input.scheduledAt).getTime();
    if (!Number.isNaN(t)) return new Date(t + 30 * 60 * 1000).toISOString();
  }
  // updated_at fallback: a driver-cancel re-open bumps updated_at, so the
  // re-opened request gets a fresh window even before migration 0011.
  const base = Math.max(
    input.createdAt ? new Date(input.createdAt).getTime() : 0,
    input.updatedAt ? new Date(input.updatedAt).getTime() : 0,
  );
  return base ? new Date(base + REQUEST_TIMEOUT_MS).toISOString() : undefined;
}
export function isRequestExpired(
  b: { status?: string; createdAt?: string | null; scheduledAt?: string | null; expiresAt?: string | null },
  now = Date.now(),
): boolean {
  if (b.status && b.status !== "requested") return b.status === "expired";
  const exp = requestExpiresAt(b);
  return exp ? new Date(exp).getTime() <= now : false;
}
