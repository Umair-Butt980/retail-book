import { route, ok, parseBody, notFound, HttpError } from "@/lib/api";
import { saleSchema } from "@/lib/validators";
import { Sale } from "@/models/Sale";
import { findOrCreateCustomer } from "@/models/Customer";
import { applyStockChanges, buildSaleLines, saleTotals } from "@/lib/inventory";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async ({ ctx, user }) => {
  const { id } = await ctx.params;
  const sale = await Sale.findById(id).lean();
  if (!sale) notFound("Bill");
  if (user.role !== "admin" && String(sale.createdBy) !== user.id) {
    throw new HttpError(403, "You can only open bills from your own counter");
  }
  return ok({ sale });
});

/** Editing a bill: put the old quantities back, then take out the new ones. */
export const PATCH = route<Ctx>(
  async ({ ctx, req, user }) => {
    const { id } = await ctx.params;
    const data = await parseBody(req, saleSchema);

    const sale = await Sale.findById(id);
    if (!sale) notFound("Bill");

    const oldItems = sale.items;
    await applyStockChanges(
      oldItems.map((i) => ({ product: i.product, change: i.qty })),
      { reason: "sale-reverted", refModel: "Sale", refId: sale._id, note: `Edit of ${sale.billNo}`, user },
    );

    try {
      const items = await buildSaleLines(data.items);
      const { subTotal, total, profit } = saleTotals(items, data.discount);

      await applyStockChanges(
        items.map((i) => ({ product: i.product, change: -i.qty })),
        { reason: "sale", refModel: "Sale", refId: sale._id, note: `Edited ${sale.billNo}`, user },
      );

      const customer = await findOrCreateCustomer(data.customerName, data.customerPhone);

      sale.set({
        customer: customer?._id ?? null,
        items,
        subTotal,
        discount: data.discount,
        total,
        profit,
        paymentMethod: data.paymentMethod,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        note: data.note,
        date: data.date ?? sale.date,
      });
      await sale.save();
      return ok({ sale });
    } catch (err) {
      // Roll the original quantities back out so stock stays truthful.
      await applyStockChanges(
        oldItems.map((i) => ({ product: i.product, change: -i.qty })),
        {
          reason: "sale",
          refModel: "Sale",
          refId: sale._id,
          note: `Restored after failed edit of ${sale.billNo}`,
          user,
        },
      );
      throw err;
    }
  },
  { roles: ["admin"] },
);

export const DELETE = route<Ctx>(
  async ({ ctx, user }) => {
    const { id } = await ctx.params;
    const sale = await Sale.findById(id);
    if (!sale) notFound("Bill");

    await applyStockChanges(
      sale.items.map((i) => ({ product: i.product, change: i.qty })),
      {
        reason: "sale-reverted",
        refModel: "Sale",
        refId: sale._id,
        note: `Deleted bill ${sale.billNo}`,
        user,
      },
    );
    await sale.deleteOne();

    return ok({ deleted: true });
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
