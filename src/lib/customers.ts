import { Types } from "mongoose";
import { Sale } from "@/models/Sale";
import { CustomerPayment } from "@/models/CustomerPayment";
import { round2 } from "@/lib/format";

export type CustomerTotals = {
  /** Number of bills made out to this customer. */
  bills: number;
  /** Everything billed to them, however they paid. */
  totalBilled: number;
  /** Of that, what was taken on credit. */
  creditBilled: number;
  /** Of that, what they paid at the counter (cash, card or bank). */
  paidUpfront: number;
  /** Payments received later against their credit. */
  received: number;
  /** Still owed: opening + credit taken - payments received. */
  balance: number;
  lastPurchase: string | null;
};

const EMPTY: CustomerTotals = {
  bills: 0,
  totalBilled: 0,
  creditBilled: 0,
  paidUpfront: 0,
  received: 0,
  balance: 0,
  lastPurchase: null,
};

/**
 * Customer balances derived from their bills and payments, never stored — the
 * same approach as vendors, so a corrected bill can't leave a stale balance.
 *
 * Only bills marked "on credit" add to what a customer owes. A bill paid by
 * cash, card or bank is settled at the counter and never enters the balance.
 */
export async function customerTotals(
  openingById: Map<string, number>,
): Promise<Map<string, CustomerTotals>> {
  const ids = [...openingById.keys()].map((id) => new Types.ObjectId(id));

  const [saleRows, paymentRows] = await Promise.all([
    Sale.aggregate<{
      _id: Types.ObjectId;
      bills: number;
      total: number;
      credit: number;
      lastPurchase: Date;
    }>([
      { $match: { customer: { $in: ids } } },
      {
        $group: {
          _id: "$customer",
          bills: { $sum: 1 },
          total: { $sum: "$total" },
          credit: { $sum: { $cond: [{ $eq: ["$paymentMethod", "credit"] }, "$total", 0] } },
          lastPurchase: { $max: "$date" },
        },
      },
    ]),
    CustomerPayment.aggregate<{ _id: Types.ObjectId; amount: number }>([
      { $match: { customer: { $in: ids } } },
      { $group: { _id: "$customer", amount: { $sum: "$amount" } } },
    ]),
  ]);

  const sales = new Map(saleRows.map((r) => [String(r._id), r]));
  const payments = new Map(paymentRows.map((r) => [String(r._id), r.amount]));

  const result = new Map<string, CustomerTotals>();
  for (const [id, opening] of openingById) {
    const sale = sales.get(id);
    const received = payments.get(id) ?? 0;
    const creditBilled = sale?.credit ?? 0;
    const totalBilled = sale?.total ?? 0;

    result.set(id, {
      ...EMPTY,
      bills: sale?.bills ?? 0,
      totalBilled: round2(totalBilled),
      creditBilled: round2(creditBilled),
      paidUpfront: round2(totalBilled - creditBilled),
      received: round2(received),
      balance: round2(Math.max(opening + creditBilled - received, 0)),
      lastPurchase: sale?.lastPurchase ? new Date(sale.lastPurchase).toISOString() : null,
    });
  }
  return result;
}
