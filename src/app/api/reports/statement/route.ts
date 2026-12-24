import { route, ok } from "@/lib/api";
import {
  dailySeries,
  expensesByCategory,
  paymentMix,
  periodTotals,
  topProducts,
} from "@/lib/analytics";
import { Expense } from "@/models/Expense";
import { addDays, endOfDay, startOfDay } from "@/lib/date";

/**
 * Profit & loss style statement for a date range: sales, cost of goods,
 * expenses and the resulting net profit.
 */
export const GET = route(
  async ({ req }) => {
    const url = new URL(req.url);
    const toParam = url.searchParams.get("to");
    const fromParam = url.searchParams.get("from");

    const to = toParam ? startOfDay(toParam) : startOfDay();
    const from = fromParam ? startOfDay(fromParam) : addDays(to, -29);

    const [totals, series, expenseSplit, top, mix, expenses] = await Promise.all([
      periodTotals(from, to),
      dailySeries(from, to),
      expensesByCategory(from, to),
      topProducts(from, to, 10),
      paymentMix(from, to),
      Expense.find({ date: { $gte: startOfDay(from), $lte: endOfDay(to) } })
        .sort({ date: -1 })
        .limit(300)
        .lean(),
    ]);

    return ok({
      from: from.toISOString(),
      to: to.toISOString(),
      totals,
      costOfGoods: Number((totals.salesTotal - totals.grossProfit).toFixed(2)),
      series,
      expensesByCategory: expenseSplit,
      topProducts: top,
      paymentMix: mix,
      expenses,
    });
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
