import { Types } from "mongoose";
import { Purchase } from "@/models/Purchase";
import { VendorPayment } from "@/models/VendorPayment";
import { Sale } from "@/models/Sale";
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

export type VendorGoodsFlow = {
  /** Cost value of everything bought from this vendor. */
  purchased: number;
  /** Cost value of that stock which has since been sold. */
  sold: number;
  /** Cost value still sitting on the shelf: purchased - sold. */
  remaining: number;
  /** What those sold goods actually fetched at the till. */
  revenue: number;
  /** revenue - sold. */
  profit: number;
};

/**
 * How much of each vendor's goods has been sold, and how much is still in
 * stock — both at cost, so "purchased - sold = remaining" always holds.
 *
 * Sales record the product, not the vendor it came from, so quantities sold
 * are attributed to vendors in proportion to how much each supplied. Where a
 * product has a single supplier — the usual case in one shop — that is exact.
 */
export async function vendorGoodsFlow(vendorIds: string[]): Promise<Map<string, VendorGoodsFlow>> {
  const ids = vendorIds.map((id) => new Types.ObjectId(id));

  type ByVendorProduct = { _id: { vendor: Types.ObjectId; product: Types.ObjectId }; qty: number; amount: number };
  type QtyByProduct = { _id: Types.ObjectId; qty: number };
  type SoldByProduct = { _id: Types.ObjectId; qty: number; amount: number };

  const [mine, allPurchases, sold] = await Promise.all([
    // What these vendors supplied, per product.
    Purchase.aggregate<ByVendorProduct>([
      { $match: { vendor: { $in: ids } } },
      { $unwind: "$items" },
      {
        $group: {
          _id: { vendor: "$vendor", product: "$items.product" },
          qty: { $sum: "$items.qty" },
          amount: { $sum: "$items.amount" },
        },
      },
    ]),
    // What every vendor supplied, so each one's share can be worked out.
    Purchase.aggregate<QtyByProduct>([
      { $unwind: "$items" },
      { $group: { _id: "$items.product", qty: { $sum: "$items.qty" } } },
    ]),
    // What has been sold of each product, and what it fetched.
    Sale.aggregate<SoldByProduct>([
      { $unwind: "$items" },
      {
        $group: {
          _id: "$items.product",
          qty: { $sum: "$items.qty" },
          amount: { $sum: "$items.amount" },
        },
      },
    ]),
  ]);

  const purchasedTotalQty = new Map(allPurchases.map((r) => [String(r._id), r.qty]));
  const soldByProduct = new Map(sold.map((r) => [String(r._id), r]));

  const result = new Map<string, VendorGoodsFlow>();
  for (const id of vendorIds) {
    result.set(id, { purchased: 0, sold: 0, remaining: 0, revenue: 0, profit: 0 });
  }

  for (const row of mine) {
    const vendorId = String(row._id.vendor);
    const acc = result.get(vendorId);
    if (!acc || row.qty <= 0) continue;

    acc.purchased += row.amount;

    const productId = String(row._id.product);
    const soldRow = soldByProduct.get(productId);
    if (!soldRow || soldRow.qty <= 0) continue;

    const totalSupplied = purchasedTotalQty.get(productId) ?? row.qty;
    const share = totalSupplied > 0 ? row.qty / totalSupplied : 0;
    // Never attribute more than this vendor actually supplied.
    const attributedQty = Math.min(soldRow.qty * share, row.qty);
    if (attributedQty <= 0) continue;

    const unitCost = row.amount / row.qty;
    acc.sold += attributedQty * unitCost;
    acc.revenue += (attributedQty / soldRow.qty) * soldRow.amount;
  }

  for (const [, acc] of result) {
    acc.purchased = round2(acc.purchased);
    acc.sold = round2(Math.min(acc.sold, acc.purchased));
    acc.remaining = round2(acc.purchased - acc.sold);
    acc.revenue = round2(acc.revenue);
    acc.profit = round2(acc.revenue - acc.sold);
  }

  return result;
}
