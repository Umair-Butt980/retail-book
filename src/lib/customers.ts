import { Types } from "mongoose";
import { Sale } from "@/models/Sale";
import { CustomerPayment } from "@/models/CustomerPayment";
import { CREDIT_GIVEN_EXPR, RECEIVED_EXPR } from "@/lib/sales";
import { round2 } from "@/lib/format";

export type CustomerTotals = {
  /** Number of bills made out to this customer. */
  bills: number;
  /** Everything billed to them, however they paid. */
  totalBilled: number;
  /** Of that, the part left unpaid at the counter. */
  creditBilled: number;
  /** What they handed over at the counter, across all their bills. */
  paidUpfront: number;
  /** Payments received later against their credit. */
  received: number;
  /** Still owed: opening + everything billed - everything they have paid. */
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
 * What they owe is everything ever billed to them, less every rupee they have
 * handed over — at the counter when the bill was written, or afterwards
 * against their credit. Deriving it this way means it never matters which
 * bill a payment was meant for.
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
      paid: number;
      credit: number;
      lastPurchase: Date;
    }>([
      { $match: { customer: { $in: ids } } },
      {
        $group: {
          _id: "$customer",
          bills: { $sum: 1 },
          total: { $sum: "$total" },
          paid: { $sum: RECEIVED_EXPR },
          credit: { $sum: CREDIT_GIVEN_EXPR },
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
    const totalBilled = sale?.total ?? 0;
    const paidUpfront = sale?.paid ?? 0;

    result.set(id, {
      ...EMPTY,
      bills: sale?.bills ?? 0,
      totalBilled: round2(totalBilled),
      creditBilled: round2(sale?.credit ?? 0),
      paidUpfront: round2(paidUpfront),
      received: round2(received),
      balance: round2(Math.max(opening + totalBilled - paidUpfront - received, 0)),
      lastPurchase: sale?.lastPurchase ? new Date(sale.lastPurchase).toISOString() : null,
    });
  }
  return result;
}

/**
 * What one customer owes right now. The counter sends its own idea of this
 * when a bill is saved, but the figure printed on the bill is taken from here
 * — two tills could be serving the same man at once.
 *
 * `exceptSale` leaves one bill out, so re-saving an edited bill measures the
 * balance as it stood before that bill was ever written.
 */
export async function balanceOf(
  customer: { _id: unknown; openingBalance?: number | null },
  exceptSale?: unknown,
): Promise<number> {
  const id = String(customer._id);
  const [saleRows, paymentRows] = await Promise.all([
    Sale.aggregate<{ _id: null; total: number; paid: number }>([
      {
        $match: {
          customer: new Types.ObjectId(id),
          ...(exceptSale ? { _id: { $ne: new Types.ObjectId(String(exceptSale)) } } : {}),
        },
      },
      { $group: { _id: null, total: { $sum: "$total" }, paid: { $sum: RECEIVED_EXPR } } },
    ]),
    CustomerPayment.aggregate<{ _id: null; amount: number }>([
      { $match: { customer: new Types.ObjectId(id) } },
      { $group: { _id: null, amount: { $sum: "$amount" } } },
    ]),
  ]);

  const billed = saleRows[0]?.total ?? 0;
  const paid = saleRows[0]?.paid ?? 0;
  const received = paymentRows[0]?.amount ?? 0;
  return round2(
    Math.max((customer.openingBalance ?? 0) + billed - paid - received, 0),
  );
}
