/**
 * The app runs for one shop in one timezone, so "today" is simply the server's
 * local calendar day. Days are keyed as YYYY-MM-DD strings.
 */

export function dayKey(d: Date | string = new Date()) {
  const date = typeof d === "string" ? new Date(d) : d;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function startOfDay(d: Date | string = new Date()) {
  const date = typeof d === "string" ? parseDayKey(d) : new Date(d);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function endOfDay(d: Date | string = new Date()) {
  const date = startOfDay(d);
  date.setDate(date.getDate() + 1);
  date.setMilliseconds(-1);
  return date;
}

/** "2026-02-01" -> local midnight on that date (not UTC midnight). */
export function parseDayKey(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  if (!y || !m || !d) return new Date(key);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function addDays(d: Date, days: number) {
  const next = new Date(d);
  next.setDate(next.getDate() + days);
  return next;
}

/** Inclusive list of day keys between two dates. */
export function dayKeyRange(from: Date, to: Date) {
  const keys: string[] = [];
  let cursor = startOfDay(from);
  const last = startOfDay(to);
  while (cursor <= last) {
    keys.push(dayKey(cursor));
    cursor = addDays(cursor, 1);
  }
  return keys;
}

export function dayLabel(key: string) {
  return parseDayKey(key).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}
