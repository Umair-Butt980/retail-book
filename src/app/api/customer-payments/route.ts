import { route, ok, parseBody, HttpError } from "@/lib/api";
import { customerPaymentSchema } from "@/lib/validators";
import { CustomerPayment } from "@/models/CustomerPayment";
import { Customer } from "@/models/Customer";
import { customerTotals } from "@/lib/customers";
import { dateRange, pageLimit } from "@/lib/query";
import { money, round2 } from "@/lib/format";

export const GET = route(
  async ({ req }) => {
    const url = new URL(req.url);
    const customer = url.searchParams.get("customer");
    const limit = pageLimit(url.searchParams.get("limit"));
    const range = dateRange(url.searchParams.get("from"), url.searchParams.get("to"));

    const payments = await CustomerPayment.find({
      ...(customer ? { customer } : {}),
      ...(range ? { date: range } : {}),
    })
      .sort({ date: -1, _id: -1 })
      .limit(limit)
      .lean();

    return ok({ payments, total: round2(payments.reduce((sum, p) => sum + p.amount, 0)) });
  },
  { roles: ["admin", "employee"] },
);

/** Receiving money against a customer's credit balance. */
export const POST = route(
  async ({ req, user }) => {
    const data = await parseBody(req, customerPaymentSchema);

    const customer = await Customer.findById(data.customer);
    if (!customer) throw new HttpError(404, "Customer not found");

    const { balance } = (await customerTotals(new Map([[data.customer, customer.openingBalance]]))).get(
      data.customer,
    )!;
    if (balance <= 0) {
      throw new HttpError(422, `${customer.name} has nothing outstanding`);
    }
    if (data.amount > balance) {
      throw new HttpError(
        422,
        `That is more than ${customer.name} owes — the balance is ${money(balance)}`,
      );
    }

    const payment = await CustomerPayment.create({
      ...data,
      customerName: customer.name,
      date: data.date ?? new Date(),
      createdBy: user.id,
      createdByName: user.name,
    });

    return ok({ payment, balance: round2(balance - data.amount) }, 201);
  },
  { roles: ["admin", "employee"] },
);

export const dynamic = "force-dynamic";
