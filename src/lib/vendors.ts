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
  /** Cost value bought from this vendor — within the date range when one is set. */
  purchased: number;
  /** Cost value bought from this vendor over all time. */
  purchasedAllTime: number;
  /** Cost value of their goods sold — within the date range when one is set. */
  sold: number;
  /** Cost value still on the shelf today, whatever range is being viewed. */
  remaining: number;
  /** What the sold goods fetched at the till, over the same range. */
  revenue: number;
  /** revenue - sold. */
  profit: number;
};

export type DateWindow = { $gte?: Date; $lte?: Date } | undefined;

type ByVendorProduct = {
  _id: { vendor: Types.ObjectId; product: Types.ObjectId };
  qty: number;
  amount: number;
};
type QtyByProduct = { _id: Types.ObjectId; qty: number };
type SoldByProduct = { _id: Types.ObjectId; qty: number; amount: number };

const EMPTY_FLOW: VendorGoodsFlow = {
  purchased: 0,
  purchasedAllTime: 0,
  sold: 0,
  remaining: 0,
  revenue: 0,
  profit: 0,
};

/** Totals sold per product, optionally limited to a date window. */
function soldPerProduct(range: DateWindow) {
  return Sale.aggregate<SoldByProduct>([
    ...(range ? [{ $match: { date: range } }] : []),
    { $unwind: "$items" },
    {
      $group: {
        _id: "$items.product",
        qty: { $sum: "$items.qty" },
        amount: { $sum: "$items.amount" },
      },
    },
  ]);
}

/**
 * How much of each vendor's goods has been bought and sold, and how much is
 * still in stock. Everything is valued at cost, so bought - sold = remaining
 * holds when no date filter is applied.
 *
 * With a date range, `purchased` and `sold` cover just that window while
 * `remaining` stays the shelf value as it stands today — "of what I buy from
 * this vendor, this is what moved in March, and this is what is left now".
 *
 * Sales record the product, not the vendor it came from, so sold quantities
 * are attributed to vendors in proportion to how much each supplied over all
 * time. Where a product has a single supplier — the usual case in one shop —
 * that is exact.
 */
export async function vendorGoodsFlow(
  vendorIds: string[],
  range?: DateWindow,
): Promise<Map<string, VendorGoodsFlow>> {
  const ids = vendorIds.map((id) => new Types.ObjectId(id));

  const [mine, mineInRange, allPurchases, soldAllTime, soldInRange] = await Promise.all([
    // What these vendors have supplied over all time, per product.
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
    // What they supplied inside the chosen window.
    range
      ? Purchase.aggregate<{ _id: Types.ObjectId; amount: number }>([
          { $match: { vendor: { $in: ids }, date: range } },
          { $group: { _id: "$vendor", amount: { $sum: "$total" } } },
        ])
      : Promise.resolve([]),
    // What every vendor supplied, so each one's share can be worked out.
    Purchase.aggregate<QtyByProduct>([
      { $unwind: "$items" },
      { $group: { _id: "$items.product", qty: { $sum: "$items.qty" } } },
    ]),
    soldPerProduct(undefined),
    range ? soldPerProduct(range) : Promise.resolve([]),
  ]);

  const supplierQty = new Map(allPurchases.map((r) => [String(r._id), r.qty]));
  const soldEver = new Map(soldAllTime.map((r) => [String(r._id), r]));
  const soldWindow = new Map((range ? soldInRange : soldAllTime).map((r) => [String(r._id), r]));
  const purchasedWindow = new Map(mineInRange.map((r) => [String(r._id), r.amount]));

  const result = new Map<string, VendorGoodsFlow>();
  for (const id of vendorIds) result.set(id, { ...EMPTY_FLOW });

  // Lifetime sold value per vendor, used only to work out what is left today.
  const soldEverValue = new Map<string, number>();

  for (const row of mine) {
    const vendorId = String(row._id.vendor);
    const acc = result.get(vendorId);
    if (!acc || row.qty <= 0) continue;

    acc.purchasedAllTime += row.amount;

    const productId = String(row._id.product);
    const totalSupplied = supplierQty.get(productId) ?? row.qty;
    const share = totalSupplied > 0 ? row.qty / totalSupplied : 0;
    const unitCost = row.amount / row.qty;

    // Lifetime, for the "still on the shelf" figure.
    const ever = soldEver.get(productId);
    if (ever && ever.qty > 0) {
      const qty = Math.min(ever.qty * share, row.qty);
      soldEverValue.set(vendorId, (soldEverValue.get(vendorId) ?? 0) + qty * unitCost);
    }

    // The window being viewed.
    const windowRow = soldWindow.get(productId);
    if (windowRow && windowRow.qty > 0) {
      const qty = Math.min(windowRow.qty * share, row.qty);
      acc.sold += qty * unitCost;
      acc.revenue += (qty / windowRow.qty) * windowRow.amount;
    }
  }

  for (const [id, acc] of result) {
    acc.purchasedAllTime = round2(acc.purchasedAllTime);
    acc.purchased = round2(range ? (purchasedWindow.get(id) ?? 0) : acc.purchasedAllTime);
    acc.sold = round2(acc.sold);
    acc.revenue = round2(acc.revenue);
    acc.profit = round2(acc.revenue - acc.sold);

    const soldEverForVendor = Math.min(soldEverValue.get(id) ?? 0, acc.purchasedAllTime);
    acc.remaining = round2(acc.purchasedAllTime - soldEverForVendor);
  }

  return result;
}
