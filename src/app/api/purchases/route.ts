import { route, ok, parseBody, HttpError } from "@/lib/api";
import { purchaseSchema } from "@/lib/validators";
import { Purchase } from "@/models/Purchase";
import { Vendor } from "@/models/Vendor";
import { Product } from "@/models/Product";
import { applyStockChanges, buildPurchaseLines } from "@/lib/inventory";
import { dateRange, pageLimit } from "@/lib/query";
import { round2 } from "@/lib/format";

export const GET = route(
  async ({ req }) => {
    const url = new URL(req.url);
    const vendor = url.searchParams.get("vendor");
    const limit = pageLimit(url.searchParams.get("limit"));
    const range = dateRange(url.searchParams.get("from"), url.searchParams.get("to"));

    const purchases = await Purchase.find({
      ...(vendor ? { vendor } : {}),
      ...(range ? { date: range } : {}),
    })
      .sort({ date: -1, _id: -1 })
      .limit(limit)
      .lean();
    const totals = purchases.reduce(
      (acc, p) => ({
        count: acc.count + 1,
        total: round2(acc.total + p.total),
        paid: round2(acc.paid + p.paidAmount),
        credit: round2(acc.credit + (p.total - p.paidAmount)),
      }),
      { count: 0, total: 0, paid: 0, credit: 0 },
    );

    return ok({ purchases, totals });
  },
  { roles: ["admin"] },
);

export const POST = route(
  async ({ req, user }) => {
    const data = await parseBody(req, purchaseSchema);

    const vendor = await Vendor.findById(data.vendor);
    if (!vendor) throw new HttpError(404, "Vendor not found");

    const items = await buildPurchaseLines(data.items);
    const total = round2(items.reduce((sum, i) => sum + i.amount, 0));
    if (data.paidAmount > total) {
      throw new HttpError(422, "Paid amount cannot be more than the purchase total");
    }

    const purchase = await Purchase.create({
      vendor: vendor._id,
      vendorName: vendor.name,
      invoiceNo: data.invoiceNo,
      date: data.date ?? new Date(),
      items,
      total,
      paidAmount: data.paidAmount,
      paymentMethod: data.paymentMethod,
      note: data.note,
      createdBy: user.id,
      createdByName: user.name,
    });

    await applyStockChanges(
      items.map((i) => ({ product: i.product, change: i.qty })),
      {
        reason: "purchase",
        refModel: "Purchase",
        refId: purchase._id,
        note: data.invoiceNo || vendor.name,
        user,
        date: purchase.date,
      },
    );

    // Goods bought at a new rate update the product's cost for future profit maths.
    await Promise.all(
      items.map((i) => Product.updateOne({ _id: i.product }, { costPrice: i.costPrice })),
    );

    return ok({ purchase }, 201);
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
