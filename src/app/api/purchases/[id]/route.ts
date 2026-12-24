import { route, ok, parseBody, notFound, HttpError } from "@/lib/api";
import { purchaseSchema } from "@/lib/validators";
import { Purchase } from "@/models/Purchase";
import { Vendor } from "@/models/Vendor";
import { applyStockChanges, buildPurchaseLines } from "@/lib/inventory";
import { round2 } from "@/lib/format";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(
  async ({ ctx }) => {
    const { id } = await ctx.params;
    const purchase = await Purchase.findById(id).lean();
    if (!purchase) notFound("Purchase");
    return ok({ purchase });
  },
  { roles: ["admin"] },
);

export const PATCH = route<Ctx>(
  async ({ ctx, req, user }) => {
    const { id } = await ctx.params;
    const data = await parseBody(req, purchaseSchema);

    const purchase = await Purchase.findById(id);
    if (!purchase) notFound("Purchase");

    const vendor = await Vendor.findById(data.vendor);
    if (!vendor) throw new HttpError(404, "Vendor not found");

    const items = await buildPurchaseLines(data.items);
    const total = round2(items.reduce((sum, i) => sum + i.amount, 0));
    if (data.paidAmount > total) {
      throw new HttpError(422, "Paid amount cannot be more than the purchase total");
    }

    // Take the previously received goods back out, then receive the new ones.
    await applyStockChanges(
      purchase.items.map((i) => ({ product: i.product, change: -i.qty })),
      {
        reason: "purchase-reverted",
        refModel: "Purchase",
        refId: purchase._id,
        note: "Purchase edited",
        user,
        allowNegative: true,
      },
    );
    await applyStockChanges(
      items.map((i) => ({ product: i.product, change: i.qty })),
      { reason: "purchase", refModel: "Purchase", refId: purchase._id, note: "Purchase edited", user },
    );

    purchase.set({
      vendor: vendor._id,
      vendorName: vendor.name,
      invoiceNo: data.invoiceNo,
      date: data.date ?? purchase.date,
      items,
      total,
      paidAmount: data.paidAmount,
      note: data.note,
    });
    await purchase.save();

    return ok({ purchase });
  },
  { roles: ["admin"] },
);

export const DELETE = route<Ctx>(
  async ({ ctx, user }) => {
    const { id } = await ctx.params;
    const purchase = await Purchase.findById(id);
    if (!purchase) notFound("Purchase");

    await applyStockChanges(
      purchase.items.map((i) => ({ product: i.product, change: -i.qty })),
      {
        reason: "purchase-reverted",
        refModel: "Purchase",
        refId: purchase._id,
        note: "Purchase deleted",
        user,
        allowNegative: true,
      },
    );
    await purchase.deleteOne();

    return ok({ deleted: true });
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
