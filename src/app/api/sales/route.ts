import { route, ok, parseBody, badRequest } from "@/lib/api";
import { saleSchema } from "@/lib/validators";
import { Sale } from "@/models/Sale";
import { nextBillNo } from "@/models/Counter";
import { findOrCreateCustomer } from "@/models/Customer";
import { balanceOf } from "@/lib/customers";
import { billFigures } from "@/lib/sales";
import { applyStockChanges, buildSaleLines, saleTotals } from "@/lib/inventory";
import { dateRange, pageLimit, searchRegex } from "@/lib/query";
import { round2 } from "@/lib/format";

export const GET = route(async ({ req, user }) => {
  const url = new URL(req.url);
  const search = url.searchParams.get("search")?.trim();
  const mine = url.searchParams.get("mine") === "1";
  const limit = pageLimit(url.searchParams.get("limit"));

  const range = dateRange(
    url.searchParams.get("from"),
    url.searchParams.get("to"),
  );
  const rx = search ? searchRegex(search) : null;
  // Employees only ever need their own counter's bills.
  const ownOnly = mine || user.role !== "admin";

  const sales = await Sale.find({
    ...(range ? { date: range } : {}),
    ...(ownOnly ? { createdBy: user.id } : {}),
    ...(rx
      ? {
          $or: [
            { billNo: rx },
            { customerName: rx },
            { customerPhone: rx },
            { "items.name": rx },
          ],
        }
      : {}),
  })
    .sort({ date: -1, _id: -1 })
    .limit(limit)
    .lean();
  const totals = sales.reduce(
    (acc, s) => ({
      count: acc.count + 1,
      total: round2(acc.total + s.total),
      profit: round2(acc.profit + s.profit),
      discount: round2(acc.discount + s.discount),
    }),
    { count: 0, total: 0, profit: 0, discount: 0 },
  );

  return ok({ sales, totals });
});

export const POST = route(async ({ req, user }) => {
  const data = await parseBody(req, saleSchema);
  // Anyone may set a rate; only the counter is held to the product's floor.
  const items = await buildSaleLines(data.items, user.role !== "admin");
  const { subTotal, total, profit } = saleTotals(items, data.discount);

  // A named bill belongs to a customer record, so credit can be tracked.
  const customer = await findOrCreateCustomer(
    data.customerName,
    data.customerPhone,
    data.customerAddress,
  );

  // What they owed before this bill, read here rather than trusted from the
  // counter — another till may have served them in the meantime.
  const previousBalance = customer ? await balanceOf(customer) : 0;
  const { grandTotal, paid } = billFigures({
    subTotal,
    discount: data.discount,
    previousBalance,
    paidAmount: data.paidAmount ?? total + previousBalance,
  });

  // Credit has to be owed by somebody; a walk-in leaves no-one to collect from.
  if (!customer && paid < grandTotal) {
    badRequest("Add a customer name or phone before leaving any amount unpaid");
  }

  // Use the number this till reserved, unless something else already took it.
  const reserved =
    data.billNo && !(await Sale.exists({ billNo: data.billNo }))
      ? data.billNo
      : null;

  const sale = await Sale.create({
    billNo: reserved ?? (await nextBillNo()),
    date: data.date ?? new Date(),
    items,
    subTotal,
    discount: data.discount,
    total,
    profit,
    paymentMethod: data.paymentMethod,
    previousBalance,
    paidAmount: paid,
    customer: customer?._id ?? null,
    customerName: data.customerName,
    customerPhone: data.customerPhone,
    customerAddress: data.customerAddress,
    note: data.note,
    createdBy: user.id,
    createdByName: user.name,
  });

  try {
    await applyStockChanges(
      items.map((i) => ({ product: i.product, change: -i.qty })),
      {
        reason: "sale",
        refModel: "Sale",
        refId: sale._id,
        note: sale.billNo,
        user,
        date: sale.date,
      },
    );
  } catch (err) {
    // Stock could not be taken out (oversold) — don't leave a dangling bill.
    await sale.deleteOne();
    throw err;
  }

  return ok({ sale }, 201);
});

export const dynamic = "force-dynamic";
