import { route, ok, parseBody, notFound, HttpError } from "@/lib/api";
import { customerUpdateSchema } from "@/lib/validators";
import { Customer, phoneKeyOf } from "@/models/Customer";
import { CustomerPayment } from "@/models/CustomerPayment";
import { Sale } from "@/models/Sale";
import { customerTotals } from "@/lib/customers";
import { saleReceived } from "@/lib/sales";
import { dateRange } from "@/lib/query";

type Ctx = { params: Promise<{ id: string }> };

/** The customer, their bills and their payments — everything the statement needs. */
export const GET = route<Ctx>(
  async ({ ctx, req }) => {
    const { id } = await ctx.params;
    const url = new URL(req.url);
    const range = dateRange(
      url.searchParams.get("from"),
      url.searchParams.get("to"),
    );

    const customer = await Customer.findById(id).lean();
    if (!customer) notFound("Customer");

    const [sales, payments, totals] = await Promise.all([
      Sale.find({ customer: id, ...(range ? { date: range } : {}) })
        .select("billNo date total paymentMethod paidAmount items")
        .sort({ date: -1, _id: -1 })
        .limit(300)
        .lean(),
      CustomerPayment.find({ customer: id, ...(range ? { date: range } : {}) })
        .sort({ date: -1, _id: -1 })
        .limit(300)
        .lean(),
      customerTotals(new Map([[id, customer.openingBalance]])),
    ]);

    return ok({
      customer: { ...customer, ...totals.get(id)! },
      // Trimmed to what the statement shows — the full bill is one click away.
      bills: sales.map((s) => ({
        _id: String(s._id),
        billNo: s.billNo,
        date: s.date,
        total: s.total,
        paymentMethod: s.paymentMethod,
        paidAmount: saleReceived(s),
        itemCount: s.items.length,
      })),
      payments,
    });
  },
  { roles: ["admin", "employee"] },
);

export const PATCH = route<Ctx>(
  async ({ ctx, req }) => {
    const { id } = await ctx.params;
    const data = await parseBody(req, customerUpdateSchema);
    // findByIdAndUpdate skips the save hook, so derive the lookup key here.
    const patch =
      data.phone !== undefined
        ? { ...data, phoneKey: phoneKeyOf(data.phone) }
        : data;
    const customer = await Customer.findByIdAndUpdate(id, patch, {
      returnDocument: "after",
    });
    if (!customer) notFound("Customer");

    // Keep the denormalised name on bills and receipts in step.
    if (data.name) {
      await Promise.all([
        Sale.updateMany({ customer: id }, { customerName: data.name }),
        CustomerPayment.updateMany(
          { customer: id },
          { customerName: data.name },
        ),
      ]);
    }
    return ok({ customer });
  },
  { roles: ["admin", "employee"] },
);

export const DELETE = route<Ctx>(
  async ({ ctx }) => {
    const { id } = await ctx.params;
    const customer = await Customer.findById(id);
    if (!customer) notFound("Customer");

    const totals = await customerTotals(
      new Map([[id, customer.openingBalance]]),
    );
    if (totals.get(id)!.balance > 0) {
      throw new HttpError(
        422,
        "This customer still owes money — settle the balance first",
      );
    }

    const [hasBills, hasPayments] = await Promise.all([
      Sale.exists({ customer: id }),
      CustomerPayment.exists({ customer: id }),
    ]);

    // Bills must keep pointing at a real customer, so archive rather than delete.
    if (hasBills || hasPayments) {
      customer.active = false;
      await customer.save();
      return ok({ archived: true, customer });
    }

    await customer.deleteOne();
    return ok({ deleted: true });
  },
  { roles: ["admin", "employee"] },
);

export const dynamic = "force-dynamic";
