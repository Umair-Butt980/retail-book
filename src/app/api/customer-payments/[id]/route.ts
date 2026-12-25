import { route, ok, notFound } from "@/lib/api";
import { CustomerPayment } from "@/models/CustomerPayment";

type Ctx = { params: Promise<{ id: string }> };

/** Undoing a receipt puts the amount back on the customer's balance. */
export const DELETE = route<Ctx>(
  async ({ ctx }) => {
    const { id } = await ctx.params;
    const payment = await CustomerPayment.findByIdAndDelete(id);
    if (!payment) notFound("Payment");
    return ok({ deleted: true });
  },
  { roles: ["admin", "employee"] },
);

export const dynamic = "force-dynamic";
