import { Sale } from "@/models/Sale";
import { Expense } from "@/models/Expense";
import { Purchase } from "@/models/Purchase";
import { VendorPayment } from "@/models/VendorPayment";
import { dayKey, dayKeyRange, endOfDay, startOfDay } from "@/lib/date";
import { round2 } from "@/lib/format";

export type PeriodTotals = {
  salesCount: number;
  salesTotal: number;
  cashSales: number;
  creditSales: number;
  discount: number;
  grossProfit: number;
  expenses: number;
  /** Gross profit minus shop expenses — what the owner actually made. */
  netProfit: number;
  purchases: number;
  purchasesPaid: number;
  vendorPayments: number;
  /** Cash in hand expected at the counter, before the opening float. */
  expectedCash: number;
};

const EMPTY: PeriodTotals = {
  salesCount: 0,
  salesTotal: 0,
  cashSales: 0,
  creditSales: 0,
  discount: 0,
  grossProfit: 0,
  expenses: 0,
  netProfit: 0,
  purchases: 0,
  purchasesPaid: 0,
  vendorPayments: 0,
  expectedCash: 0,
};

/** Aggregated numbers for an inclusive date range. */
export async function periodTotals(from: Date, to: Date): Promise<PeriodTotals> {
  const range = { $gte: startOfDay(from), $lte: endOfDay(to) };

  const [saleRows, expenseRows, purchaseRows, paymentRows] = await Promise.all([
    Sale.aggregate<{
      _id: null;
      count: number;
      total: number;
      profit: number;
      discount: number;
      cash: number;
      credit: number;
    }>([
      { $match: { date: range } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          total: { $sum: "$total" },
          profit: { $sum: "$profit" },
          discount: { $sum: "$discount" },
          cash: { $sum: { $cond: [{ $eq: ["$paymentMethod", "cash"] }, "$total", 0] } },
          credit: { $sum: { $cond: [{ $eq: ["$paymentMethod", "credit"] }, "$total", 0] } },
        },
      },
    ]),
    Expense.aggregate<{ _id: null; total: number }>([
      { $match: { date: range } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
    Purchase.aggregate<{ _id: null; total: number; paid: number }>([
      { $match: { date: range } },
      { $group: { _id: null, total: { $sum: "$total" }, paid: { $sum: "$paidAmount" } } },
    ]),
    VendorPayment.aggregate<{ _id: null; total: number }>([
      { $match: { date: range } },
      { $group: { _id: null, total: { $sum: "$amount" } } },
    ]),
  ]);

  const sales = saleRows[0];
  const expenses = round2(expenseRows[0]?.total ?? 0);
  const grossProfit = round2(sales?.profit ?? 0);
  const purchasesPaid = round2(purchaseRows[0]?.paid ?? 0);
  const vendorPayments = round2(paymentRows[0]?.total ?? 0);
  const cashSales = round2(sales?.cash ?? 0);

  return {
    ...EMPTY,
    salesCount: sales?.count ?? 0,
    salesTotal: round2(sales?.total ?? 0),
    cashSales,
    creditSales: round2(sales?.credit ?? 0),
    discount: round2(sales?.discount ?? 0),
    grossProfit,
    expenses,
    netProfit: round2(grossProfit - expenses),
    purchases: round2(purchaseRows[0]?.total ?? 0),
    purchasesPaid,
    vendorPayments,
    expectedCash: round2(cashSales - expenses - purchasesPaid - vendorPayments),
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
      $group: {
        _id: "$items.product",
        name: { $first: "$items.name" },
        qty: { $sum: "$items.qty" },
        revenue: { $sum: "$items.amount" },
        profit: { $sum: { $multiply: [{ $subtract: ["$items.price", "$items.costPrice"] }, "$items.qty"] } },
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

export async function paymentMix(from: Date, to: Date) {
  const rows = await Sale.aggregate<{ _id: string; total: number; count: number }>([
    { $match: { date: { $gte: startOfDay(from), $lte: endOfDay(to) } } },
    { $group: { _id: "$paymentMethod", total: { $sum: "$total" }, count: { $sum: 1 } } },
    { $sort: { total: -1 } },
  ]);
  return rows.map((r) => ({ method: r._id ?? "cash", total: round2(r.total), count: r.count }));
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
