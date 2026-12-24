import { Types } from "mongoose";
import { Purchase } from "@/models/Purchase";
import { VendorPayment } from "@/models/VendorPayment";
import { round2 } from "@/lib/format";

export type VendorTotals = {
  purchased: number;
  paidAtPurchase: number;
  payments: number;
  /** Still owed: opening + credit taken - payments made. */
  balance: number;
};

/**
 * Credit balances per vendor, derived from purchases and payments rather than
 * stored, so a corrected entry can never leave a stale balance behind.
 */
export async function vendorTotals(openingById: Map<string, number>): Promise<Map<string, VendorTotals>> {
  const ids = [...openingById.keys()].map((id) => new Types.ObjectId(id));

  const [purchaseRows, paymentRows] = await Promise.all([
    Purchase.aggregate<{ _id: Types.ObjectId; total: number; paid: number }>([
      { $match: { vendor: { $in: ids } } },
      { $group: { _id: "$vendor", total: { $sum: "$total" }, paid: { $sum: "$paidAmount" } } },
    ]),
    VendorPayment.aggregate<{ _id: Types.ObjectId; amount: number }>([
      { $match: { vendor: { $in: ids } } },
      { $group: { _id: "$vendor", amount: { $sum: "$amount" } } },
    ]),
  ]);

  const purchases = new Map(purchaseRows.map((r) => [String(r._id), r]));
  const payments = new Map(paymentRows.map((r) => [String(r._id), r.amount]));

  const result = new Map<string, VendorTotals>();
  for (const [id, opening] of openingById) {
    const purchased = purchases.get(id)?.total ?? 0;
    const paidAtPurchase = purchases.get(id)?.paid ?? 0;
    const paid = payments.get(id) ?? 0;
    result.set(id, {
      purchased: round2(purchased),
      paidAtPurchase: round2(paidAtPurchase),
      payments: round2(paid),
      balance: round2(opening + purchased - paidAtPurchase - paid),
    });
  }
  return result;
}
