import { Types } from "mongoose";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { HttpError } from "@/lib/api";
import { money, round2 } from "@/lib/format";
import type { SessionUser } from "@/lib/auth";

export type RawItem = { product: string; qty: number; price?: number; costPrice?: number };

export type SaleLine = {
  product: Types.ObjectId;
  name: string;
  unit: string;
  qty: number;
  price: number;
  costPrice: number;
  amount: number;
};

export type PurchaseLine = {
  product: Types.ObjectId;
  name: string;
  unit: string;
  qty: number;
  costPrice: number;
  amount: number;
};

/**
 * Collapses rows that are the same product at the same price into one line.
 * A product sold at two different prices stays as two lines.
 */
function mergeItems(items: RawItem[]) {
  const merged = new Map<string, RawItem>();
  for (const item of items) {
    const key = `${item.product}|${item.price ?? ""}|${item.costPrice ?? ""}`;
    const existing = merged.get(key);
    if (existing) existing.qty = round2(existing.qty + item.qty);
    else merged.set(key, { ...item });
  }
  return [...merged.values()];
}

async function loadProducts(items: RawItem[]) {
  const ids = [...new Set(items.map((i) => i.product))];
  const products = await Product.find({ _id: { $in: ids } });
  const byId = new Map(products.map((p) => [String(p._id), p]));
  for (const id of ids) {
    if (!byId.has(id)) throw new HttpError(404, "One of the selected products no longer exists");
  }
  return byId;
}

export async function buildSaleLines(rawItems: RawItem[]) {
  const items = mergeItems(rawItems);
  const byId = await loadProducts(items);

  return items.map<SaleLine>((item) => {
    const product = byId.get(item.product)!;
    const price = round2(item.price ?? product.salePrice);
    const qty = round2(item.qty);

    // Price guard rails set on the product. Zero means "no limit".
    if (product.minPrice > 0 && price < product.minPrice) {
      throw new HttpError(
        422,
        `"${product.name}" cannot be sold below ${money(product.minPrice)} — you entered ${money(price)}`,
      );
    }
    if (product.maxPrice > 0 && price > product.maxPrice) {
      throw new HttpError(
        422,
        `"${product.name}" cannot be sold above ${money(product.maxPrice)} — you entered ${money(price)}`,
      );
    }

    return {
      product: product._id,
      name: product.name,
      unit: product.unit,
      qty,
      price,
      costPrice: round2(item.costPrice ?? product.costPrice),
      amount: round2(price * qty),
    };
  });
}

export async function buildPurchaseLines(rawItems: RawItem[]) {
  const items = mergeItems(rawItems);
  const byId = await loadProducts(items);

  return items.map<PurchaseLine>((item) => {
    const product = byId.get(item.product)!;
    const costPrice = round2(item.costPrice ?? product.costPrice);
    const qty = round2(item.qty);
    return {
      product: product._id,
      name: product.name,
      unit: product.unit,
      qty,
      costPrice,
      amount: round2(costPrice * qty),
    };
  });
}

type StockChange = { product: Types.ObjectId | string; name?: string; change: number };

/**
 * Applies signed stock changes and writes the matching movement rows.
 *
 * Stock can never go below zero — there is no override. Goods that are not on
 * the shelf cannot be sold, and goods already sold cannot be un-received, so
 * undoing a purchase that has since been sold is refused rather than silently
 * pushing the count negative.
 */
export async function applyStockChanges(
  changes: StockChange[],
  opts: {
    reason: "purchase" | "sale" | "adjustment" | "sale-reverted" | "purchase-reverted";
    refModel?: string;
    refId?: Types.ObjectId;
    note?: string;
    user: SessionUser;
    date?: Date;
  },
) {
  // One net change per product, so repeated lines can't slip past the stock check.
  const net = new Map<string, number>();
  for (const change of changes) {
    const key = String(change.product);
    net.set(key, round2((net.get(key) ?? 0) + change.change));
  }

  const products = await Product.find({ _id: { $in: [...net.keys()] } });
  const byId = new Map(products.map((p) => [String(p._id), p]));

  const undoing = opts.reason === "purchase-reverted";
  for (const [id, change] of net) {
    const product = byId.get(id);
    if (!product || change >= 0) continue;
    if (round2(product.stock + change) >= 0) continue;

    const have = `${product.stock} ${product.unit}`;
    throw new HttpError(
      422,
      undoing
        ? `Cannot undo this — "${product.name}" has only ${have} left, less than the ${-change} ${product.unit} it brought in. Those goods have already been sold.`
        : `Not enough stock for "${product.name}" — only ${have} left`,
    );
  }

  const movements = [];
  for (const [id, change] of net) {
    const product = byId.get(id);
    if (!product || change === 0) continue;
    product.stock = round2(product.stock + change);
    await product.save();
    movements.push({
      product: product._id,
      productName: product.name,
      change,
      balanceAfter: product.stock,
      reason: opts.reason,
      refModel: opts.refModel ?? "",
      refId: opts.refId ?? null,
      note: opts.note ?? "",
      date: opts.date ?? new Date(),
      createdBy: opts.user.id,
      createdByName: opts.user.name,
    });
  }
  if (movements.length) await StockMovement.insertMany(movements);
}

export function saleTotals(lines: SaleLine[], discount: number) {
  const subTotal = round2(lines.reduce((sum, l) => sum + l.amount, 0));
  const cost = round2(lines.reduce((sum, l) => sum + l.costPrice * l.qty, 0));
  const total = round2(Math.max(subTotal - discount, 0));
  return { subTotal, total, profit: round2(total - cost) };
}
