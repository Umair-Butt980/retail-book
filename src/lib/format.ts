import { SHOP } from "@/lib/shop";

/** Rounds to 2 decimals without float noise (0.1 + 0.2 -> 0.3). */
export function round2(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function money(n: number | null | undefined, withSymbol = true) {
  const value = round2(Number(n ?? 0));
  const text = value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return withSymbol ? `${SHOP.currency} ${text}` : text;
}

/** Compact form for dashboard tiles: Rs 12.4k */
export function moneyShort(n: number | null | undefined) {
  const value = Number(n ?? 0);
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${SHOP.currency} ${(value / 1_000_000).toFixed(2)}M`;
  if (abs >= 1_000) return `${SHOP.currency} ${(value / 1_000).toFixed(1)}k`;
  return money(value);
}

export function qty(n: number | null | undefined, unit?: string) {
  const value = Number(n ?? 0);
  const text = Number.isInteger(value) ? String(value) : value.toFixed(3).replace(/0+$/, "");
  return unit ? `${text} ${unit}` : text;
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatDateTime(value: string | Date | null | undefined) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
