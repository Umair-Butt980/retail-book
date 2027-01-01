import { Sale } from "@/models/Sale";
import { Expense } from "@/models/Expense";
import { Purchase } from "@/models/Purchase";
import { VendorPayment } from "@/models/VendorPayment";
import { CustomerPayment } from "@/models/CustomerPayment";
import {
  CREDIT_GIVEN_EXPR,
  OLD_DUES_COLLECTED_EXPR,
  RECEIVED_EXPR,
  receivedByMethod,
} from "@/lib/sales";
import { dayKey, dayKeyRange, endOfDay, startOfDay } from "@/lib/date";
import { round2 } from "@/lib/format";

export type PeriodTotals = {
  salesCount: number;
  /** Billed before any discount. */
  grossSales: number;
  discount: number;
  /** Billed after discount — the figure every other total is built on. */
  salesTotal: number;
  /** Cash handed over at the counter on bills, old dues included. */
  cashSales: number;
  /** Taken on bills by card or bank transfer. */
  cardBankSales: number;
  /** Goods billed today that were left unpaid. */
  creditSales: number;
  /** Of the money taken on bills, the part that settled an earlier balance. */
  oldDuesOnBills: number;
  /** salesTotal - grossProfit. */
  costOfGoods: number;
  grossProfit: number;
  expenses: number;
  /** Gross profit minus shop expenses — what the owner actually made. */
  netProfit: number;
  purchases: number;
  purchasesPaid: number;
  vendorPayments: number;
  /** Of those, the ones that actually left the till. */
  vendorCashPayments: number;
  /** Paid on purchases, and the cash part of it. */
  purchasesPaidCash: number;
  /** Money taken from customers against earlier credit. */
  customerReceipts: number;
  customerCashReceipts: number;
  /** Cash in hand expected at the counter, before the opening float. */
  expectedCash: number;
};

const EMPTY: PeriodTotals = {
  salesCount: 0,
  grossSales: 0,
  discount: 0,
  salesTotal: 0,
  cashSales: 0,
  cardBankSales: 0,
  creditSales: 0,
  oldDuesOnBills: 0,
  costOfGoods: 0,
  grossProfit: 0,
  expenses: 0,
  netProfit: 0,
  purchases: 0,
  purchasesPaid: 0,
  purchasesPaidCash: 0,
  vendorPayments: 0,
  vendorCashPayments: 0,
  customerReceipts: 0,
  customerCashReceipts: 0,
  expectedCash: 0,
};

/** Aggregated numbers for an inclusive date range. */
export async function periodTotals(from: Date, to: Date): Promise<PeriodTotals> {
  const range = { $gte: startOfDay(from), $lte: endOfDay(to) };

  const [saleRows, expenseRows, purchaseRows, paymentRows, receiptRows] = await Promise.all([
    Sale.aggregate<{
      _id: null;
      count: number;
      total: number;
      profit: number;
      discount: number;
      cash: number;
      card: number;
      bank: number;
      credit: number;
      oldDues: number;
    }>([
      { $match: { date: range } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          total: { $sum: "$total" },
          profit: { $sum: "$profit" },
          discount: { $sum: "$discount" },
          // Money actually taken, split by how it came in. A bill paid in
          // part counts only what was handed over.
          cash: { $sum: receivedByMethod("cash") },
          card: { $sum: receivedByMethod("card") },
          bank: { $sum: receivedByMethod("bank") },
          credit: { $sum: CREDIT_GIVEN_EXPR },
          oldDues: { $sum: OLD_DUES_COLLECTED_EXPR },
        },
      },
    ]),
    Expense.aggregate<{ _id: null; total: number }>([
      { $match: { date: range } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    Purchase.aggregate<{ _id: null; total: number; paid: number; paidCash: number }>([
      { $match: { date: range } },
      {
        $group: {
          _id: null,
          total: { $sum: "$total" },
          paid: { $sum: "$paidAmount" },
          // Goods paid for by bank or transfer never touch the till.
          paidCash: {
            $sum: {
              $cond: [{ $eq: [{ $ifNull: ["$paymentMethod", "cash"] }, "cash"] }, "$paidAmount", 0],
            },
          },
        },
      },
    ]),
    VendorPayment.aggregate<{ _id: null; total: number; cash: number }>([
      { $match: { date: range } },
      {
        $group: {
          _id: null,
          total: { $sum: "$amount" },
          // Only a cash payment takes money out of the till.
          cash: { $sum: { $cond: [{ $eq: ["$method", "cash"] }, "$amount", 0] } },
        },
      },
    ]),
    CustomerPayment.aggregate<{ _id: null; total: number; cash: number }>([
      { $match: { date: range } },
      {
        $group: {
          _id: null,
          total: { $sum: "$amount" },
          cash: { $sum: { $cond: [{ $eq: ["$method", "cash"] }, "$amount", 0] } },
        },
      },
    ]),
  ]);

  const sales = saleRows[0];
  const expenses = round2(expenseRows[0]?.total ?? 0);
  const grossProfit = round2(sales?.profit ?? 0);
  const purchasesPaid = round2(purchaseRows[0]?.paid ?? 0);
  const purchasesPaidCash = round2(purchaseRows[0]?.paidCash ?? 0);
  const vendorPayments = round2(paymentRows[0]?.total ?? 0);
  const vendorCashPayments = round2(paymentRows[0]?.cash ?? 0);
  const customerReceipts = round2(receiptRows[0]?.total ?? 0);
  const customerCashReceipts = round2(receiptRows[0]?.cash ?? 0);
  const cashSales = round2(sales?.cash ?? 0);
  const salesTotal = round2(sales?.total ?? 0);
  const discount = round2(sales?.discount ?? 0);

  return {
    ...EMPTY,
    salesCount: sales?.count ?? 0,
    grossSales: round2(salesTotal + discount),
    discount,
    salesTotal,
    cashSales,
    cardBankSales: round2((sales?.card ?? 0) + (sales?.bank ?? 0)),
    creditSales: round2(sales?.credit ?? 0),
    oldDuesOnBills: round2(sales?.oldDues ?? 0),
    costOfGoods: round2(salesTotal - grossProfit),
    grossProfit,
    expenses,
    netProfit: round2(grossProfit - expenses),
    purchases: round2(purchaseRows[0]?.total ?? 0),
    purchasesPaid,
    purchasesPaidCash,
    vendorPayments,
    vendorCashPayments,
    customerReceipts,
    customerCashReceipts,
    // What should be in the drawer: cash taken in, less cash paid out.
    expectedCash: round2(
      cashSales + customerCashReceipts - expenses - purchasesPaidCash - vendorCashPayments,
    ),
  };
}

export async function dayTotals(day: string) {
  const date = startOfDay(day);
  return periodTotals(date, date);
}

export type DayPoint = {
  day: string;
  sales: number;
  profit: number;
  expenses: number;
  netProfit: number;
  bills: number;
};

/** One point per day for the dashboard charts. */
export async function dailySeries(from: Date, to: Date): Promise<DayPoint[]> {
  const range = { $gte: startOfDay(from), $lte: endOfDay(to) };

  const [sales, expenses] = await Promise.all([
    Sale.aggregate<{ _id: string; sales: number; profit: number; bills: number }>([
      { $match: { date: range } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
          sales: { $sum: "$total" },
          profit: { $sum: "$profit" },
          bills: { $sum: 1 },
        },
      },
    ]),
    Expense.aggregate<{ _id: string; expenses: number }>([
      { $match: { date: range } },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
          expenses: { $sum: "$amount" },
        },
      },
    ]),
  ]);

  const salesByDay = new Map(sales.map((s) => [s._id, s]));
  const expensesByDay = new Map(expenses.map((e) => [e._id, e.expenses]));

  return dayKeyRange(from, to).map((day) => {
    const s = salesByDay.get(day);
    const profit = round2(s?.profit ?? 0);
    const spend = round2(expensesByDay.get(day) ?? 0);
    return {
      day,
      sales: round2(s?.sales ?? 0),
      profit,
      expenses: spend,
      netProfit: round2(profit - spend),
      bills: s?.bills ?? 0,
    };
  });
}

/** Best sellers in a range, ranked by revenue. */
export async function topProducts(from: Date, to: Date, limit = 5) {
  const rows = await Sale.aggregate<{ _id: string; name: string; qty: number; revenue: number; profit: number }>([
    { $match: { date: { $gte: startOfDay(from), $lte: endOfDay(to) } } },
    { $unwind: "$items" },
    {
      // A bill's discount belongs to its lines in proportion to their value,
      // so the per-item figures add up to the bill's own total and profit.
      $addFields: {
        lineNet: {
          $cond: [
            { $gt: ["$subTotal", 0] },
            {
              $subtract: [
                "$items.amount",
                { $multiply: ["$discount", { $divide: ["$items.amount", "$subTotal"] }] },
              ],
            },
            "$items.amount",
          ],
        },
      },
    },
    {
      $group: {
        _id: "$items.product",
        name: { $first: "$items.name" },
        qty: { $sum: "$items.qty" },
        revenue: { $sum: "$lineNet" },
        profit: {
          $sum: {
            $subtract: ["$lineNet", { $multiply: ["$items.costPrice", "$items.qty"] }],
          },
        },
      },
    },
    { $sort: { revenue: -1 } },
    { $limit: limit },
  ]);

  return rows.map((r) => ({
    id: String(r._id),
    name: r.name,
    qty: round2(r.qty),
    revenue: round2(r.revenue),
    profit: round2(r.profit),
  }));
}

/**
 * How the period's billing was settled. A part-paid bill appears in two
 * buckets — what was handed over, and what was left on credit — so the
 * figures add up to everything billed.
 */
export async function paymentMix(from: Date, to: Date) {
  const onThisBill = { $min: [RECEIVED_EXPR, "$total"] };
  const rows = await Sale.aggregate<{
    _id: string;
    received: number;
    receivedCount: number;
    credit: number;
    creditCount: number;
  }>([
    { $match: { date: { $gte: startOfDay(from), $lte: endOfDay(to) } } },
    {
      $group: {
        _id: { $ifNull: ["$paymentMethod", "cash"] },
        // Old dues collected at the till belong to the payment that cleared
        // them, not to this period's billing.
        received: { $sum: onThisBill },
        receivedCount: { $sum: { $cond: [{ $gt: [onThisBill, 0] }, 1, 0] } },
        credit: { $sum: CREDIT_GIVEN_EXPR },
        creditCount: { $sum: { $cond: [{ $gt: [CREDIT_GIVEN_EXPR, 0] }, 1, 0] } },
      },
    },
  ]);

  const mix = new Map<string, { total: number; count: number }>();
  const add = (method: string, total: number, count: number) => {
    if (total <= 0) return;
    const at = mix.get(method) ?? { total: 0, count: 0 };
    mix.set(method, { total: at.total + total, count: at.count + count });
  };
  for (const row of rows) {
    // "credit" is how a fully unpaid bill was marked before part payment
    // existed; nothing was received on those, so the label never shows.
    add(row._id === "credit" ? "cash" : row._id, row.received, row.receivedCount);
    add("credit", row.credit, row.creditCount);
  }

  return [...mix]
    .map(([method, v]) => ({ method, total: round2(v.total), count: v.count }))
    .sort((a, b) => b.total - a.total);
}

export async function expensesByCategory(from: Date, to: Date) {
  const rows = await Expense.aggregate<{ _id: string; total: number }>([
    { $match: { date: { $gte: startOfDay(from), $lte: endOfDay(to) } } },
    { $group: { _id: "$category", total: { $sum: "$amount" } } },
    { $sort: { total: -1 } },
  ]);
  return rows.map((r) => ({ category: r._id || "Misc", total: round2(r.total) }));
}

export const todayKey = () => dayKey();
