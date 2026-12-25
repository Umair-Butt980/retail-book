import { route, ok, parseBody } from "@/lib/api";
import { dayCloseSchema } from "@/lib/validators";
import { DayClose } from "@/models/DayClose";
import { Expense } from "@/models/Expense";
import { dayTotals } from "@/lib/analytics";
import { dayKey, endOfDay, startOfDay } from "@/lib/date";
import { round2 } from "@/lib/format";

/** Everything the owner needs to see before closing the counter for a day. */
export const GET = route(
  async ({ req }) => {
    const url = new URL(req.url);
    const day = url.searchParams.get("day") || dayKey();

    const [totals, expenses, existing, recent] = await Promise.all([
      dayTotals(day),
      Expense.find({ date: { $gte: startOfDay(day), $lte: endOfDay(day) } }).sort({ date: -1 }).lean(),
      DayClose.findOne({ day }).lean(),
      DayClose.find().sort({ day: -1 }).limit(14).lean(),
    ]);

    return ok({ day, totals, expenses, dayClose: existing, recent });
  },
  { roles: ["admin"] },
);

/** Closes (or re-closes) a day, snapshotting its numbers. */
export const POST = route(
  async ({ req, user }) => {
    const data = await parseBody(req, dayCloseSchema);
    const day = data.day || dayKey();
    const totals = await dayTotals(day);

    const expectedCash = round2(data.openingCash + totals.expectedCash);

    const dayClose = await DayClose.findOneAndUpdate(
      { day },
      {
        day,
        openingCash: data.openingCash,
        countedCash: data.countedCash,
        note: data.note,
        totals: {
          salesCount: totals.salesCount,
          salesTotal: totals.salesTotal,
          cashSales: totals.cashSales,
          grossProfit: totals.grossProfit,
          expenses: totals.expenses,
          netProfit: totals.netProfit,
          vendorPayments: totals.vendorPayments,
          purchases: totals.purchases,
          expectedCash,
          cashDifference: round2(data.countedCash - expectedCash),
        },
        closedBy: user.id,
        closedByName: user.name,
        closedAt: new Date(),
      },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
    );

    return ok({ dayClose });
  },
  { roles: ["admin"] },
);

/** Reopens a day so late entries can still be recorded. */
export const DELETE = route(
  async ({ req }) => {
    const url = new URL(req.url);
    const day = url.searchParams.get("day") || dayKey();
    await DayClose.deleteOne({ day });
    return ok({ reopened: true, day });
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
