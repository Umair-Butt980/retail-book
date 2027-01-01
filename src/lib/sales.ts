import { round2 } from "@/lib/format";

/**
 * What a bill means in money terms.
 *
 * A bill has three figures that are easy to confuse:
 *
 * - `total`      the goods on this bill, after discount. This alone is the
 *                shop's revenue, and the only part profit is taken from.
 * - `previousBalance`  what the customer already owed. It is a snapshot for
 *                printing — it is *not* revenue and must never be added to
 *                sales, because the bills that created it are already counted.
 * - `paidAmount` money handed over at the counter. It pays this bill first and
 *                then eats into what was owed before, so it can be larger than
 *                `total`.
 *
 * What the customer still owes after the bill is therefore
 * `previousBalance + total - paidAmount`.
 */
export type SaleMoney = {
  total: number;
  previousBalance?: number | null;
  paidAmount?: number | null;
  paymentMethod?: string | null;
};

/**
 * Money received on a bill. Bills written before part payment existed carry no
 * `paidAmount`: those marked "credit" were paid nothing, and every other one
 * was settled in full at the counter.
 */
export function saleReceived(sale: SaleMoney): number {
  if (sale.paidAmount != null) return round2(sale.paidAmount);
  return sale.paymentMethod === "credit" ? 0 : round2(sale.total);
}

/** The same rule, for a MongoDB aggregation pipeline. */
export const RECEIVED_EXPR = {
  $ifNull: [
    "$paidAmount",
    { $cond: [{ $eq: ["$paymentMethod", "credit"] }, 0, "$total"] },
  ],
} as const;

/** Received by this method only — "cash" for the till, say. */
export const receivedByMethod = (method: string) => ({
  $cond: [{ $eq: [{ $ifNull: ["$paymentMethod", "cash"] }, method] }, RECEIVED_EXPR, 0],
});

/**
 * Credit newly given on a bill: the part of its own goods left unpaid.
 * Anything paid over the bill's total went against older dues instead, and is
 * picked up by {@link OLD_DUES_COLLECTED_EXPR}.
 */
export const CREDIT_GIVEN_EXPR = {
  $max: [{ $subtract: ["$total", RECEIVED_EXPR] }, 0],
};

/** Of the money taken on bills, the part that settled an earlier balance. */
export const OLD_DUES_COLLECTED_EXPR = {
  $max: [{ $subtract: [RECEIVED_EXPR, "$total"] }, 0],
};

/** The bill's own arithmetic, shared by the counter, the print and the server. */
export function billFigures(input: {
  subTotal: number;
  discount: number;
  previousBalance: number;
  paidAmount: number;
}) {
  const total = round2(input.subTotal - input.discount);
  const previousBalance = round2(input.previousBalance);
  const grandTotal = round2(total + previousBalance);
  // The shop never takes more than is owed, so the balance cannot go negative.
  const paid = round2(Math.min(Math.max(input.paidAmount, 0), grandTotal));
  return {
    total,
    previousBalance,
    grandTotal,
    paid,
    balance: round2(grandTotal - paid),
  };
}
