import { route, ok } from "@/lib/api";
import { Product } from "@/models/Product";
import { Vendor } from "@/models/Vendor";
import { DayClose } from "@/models/DayClose";
import {
  dailySeries,
  expensesByCategory,
  paymentMix,
  periodTotals,
  topProducts,
} from "@/lib/analytics";
import { vendorTotals } from "@/lib/vendors";
import { addDays, dayKey, startOfDay } from "@/lib/date";
import { round2 } from "@/lib/format";

export const GET = route(
  async ({ req }) => {
    const url = new URL(req.url);
    const days = Math.min(Math.max(Number(url.searchParams.get("days") ?? 14), 7), 90);

    const today = startOfDay();
    const rangeStart = addDays(today, -(days - 1));
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

    const [todayTotals, monthTotals, rangeTotals, series, top, mix, expenseSplit, vendors, lowStock, closed] =
      await Promise.all([
        periodTotals(today, today),
        periodTotals(monthStart, today),
        periodTotals(rangeStart, today),
        dailySeries(rangeStart, today),
        topProducts(rangeStart, today, 6),
        paymentMix(rangeStart, today),
        expensesByCategory(monthStart, today),
        Vendor.find({ active: true }).select("name openingBalance").lean(),
        Product.find({ active: true, $expr: { $lte: ["$stock", "$lowStockAt"] } })
          .select("name stock unit lowStockAt")
          .sort({ stock: 1 })
          .limit(10)
          .lean(),
        DayClose.findOne({ day: dayKey(today) }).lean(),
      ]);

    const balances = await vendorTotals(new Map(vendors.map((v) => [String(v._id), v.openingBalance])));
    const owedRows = vendors
      .map((v) => ({ id: String(v._id), name: v.name, balance: balances.get(String(v._id))!.balance }))
      .filter((v) => v.balance > 0)
      .sort((a, b) => b.balance - a.balance);

    const stockValue = await Product.aggregate<{ _id: null; cost: number; retail: number }>([
      { $match: { active: true } },
      {
        $group: {
          _id: null,
          cost: { $sum: { $multiply: ["$stock", "$costPrice"] } },
          retail: { $sum: { $multiply: ["$stock", "$salePrice"] } },
        },
      },
    ]);

    return ok({
      today: todayTotals,
      month: monthTotals,
      range: { days, ...rangeTotals },
      series,
      topProducts: top,
      paymentMix: mix,
      expensesByCategory: expenseSplit,
      vendors: {
        totalPayable: round2(owedRows.reduce((s, v) => s + v.balance, 0)),
        top: owedRows.slice(0, 6),
      },
      inventory: {
        lowStock,
        stockValueCost: round2(stockValue[0]?.cost ?? 0),
        stockValueRetail: round2(stockValue[0]?.retail ?? 0),
      },
      dayClosed: Boolean(closed),
    });
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
