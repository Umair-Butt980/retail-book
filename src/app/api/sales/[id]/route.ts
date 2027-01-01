import { route, ok, parseBody, notFound, badRequest } from "@/lib/api";
import { saleSchema } from "@/lib/validators";
import { Sale } from "@/models/Sale";
import { findOrCreateCustomer } from "@/models/Customer";
import { balanceOf } from "@/lib/customers";
import { billFigures } from "@/lib/sales";
import { applyStockChanges, buildSaleLines, saleTotals } from "@/lib/inventory";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async ({ ctx }) => {
  const { id } = await ctx.params;
  const sale = await Sale.findById(id).lean();
  if (!sale) notFound("Bill");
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
      // Editing a bill is admin-only, so the floor price does not apply.
      const items = await buildSaleLines(data.items, false);
      const { subTotal, total, profit } = saleTotals(items, data.discount);

      await applyStockChanges(
        items.map((i) => ({ product: i.product, change: -i.qty })),
        { reason: "sale", refModel: "Sale", refId: sale._id, note: `Edited ${sale.billNo}`, user },
      );

      const customer = await findOrCreateCustomer(
        data.customerName,
        data.customerPhone,
        data.customerAddress,
      );

      // The balance as it stood before this bill — so re-saving it doesn't
      // count the credit this very bill created as an older debt.
      const previousBalance = customer ? await balanceOf(customer, sale._id) : 0;
      const { grandTotal, paid } = billFigures({
        subTotal,
        discount: data.discount,
        previousBalance,
        paidAmount: data.paidAmount ?? total + previousBalance,
      });
      if (!customer && paid < grandTotal) {
        badRequest("Add a customer name or phone before leaving any amount unpaid");
      }

      sale.set({
        customer: customer?._id ?? null,
        items,
        subTotal,
        discount: data.discount,
        total,
        profit,
        paymentMethod: data.paymentMethod,
        previousBalance,
        paidAmount: paid,
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        customerAddress: data.customerAddress,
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
