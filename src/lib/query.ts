import { endOfDay, startOfDay } from "@/lib/date";

/** Builds a Mongo date-range clause, or undefined when no bounds were given. */
export function dateRange(from?: string | null, to?: string | null) {
  if (!from && !to) return undefined;
  const range: { $gte?: Date; $lte?: Date } = {};
  if (from) range.$gte = startOfDay(from);
  if (to) range.$lte = endOfDay(to);
  return range;
}

/** Case-insensitive regex that treats the needle as literal text. */
export function searchRegex(text: string) {
  return new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

/** Clamps a `limit` query param. */
export function pageLimit(value: string | null, fallback = 100, max = 500) {
  const n = Number(value ?? fallback);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.trunc(n), max);
}
