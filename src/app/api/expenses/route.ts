import { route, ok, parseBody } from "@/lib/api";
import { expenseSchema } from "@/lib/validators";
import { Expense } from "@/models/Expense";
import { dateRange, pageLimit } from "@/lib/query";
import { round2 } from "@/lib/format";

export const GET = route(
  async ({ req }) => {
    const url = new URL(req.url);
    const category = url.searchParams.get("category");
    const limit = pageLimit(url.searchParams.get("limit"), 200);
    const range = dateRange(url.searchParams.get("from"), url.searchParams.get("to"));

    const expenses = await Expense.find({
      ...(category && category !== "all" ? { category } : {}),
      ...(range ? { date: range } : {}),
    })
      .sort({ date: -1, _id: -1 })
      .limit(limit)
      .lean();
    const total = round2(expenses.reduce((sum, e) => sum + e.amount, 0));

    const byCategory = new Map<string, number>();
    for (const e of expenses) {
      byCategory.set(e.category, round2((byCategory.get(e.category) ?? 0) + e.amount));
    }

    return ok({
      expenses,
      total,
      byCategory: [...byCategory.entries()]
        .map(([category, amount]) => ({ category, amount }))
        .sort((a, b) => b.amount - a.amount),
    });
  },
  { roles: ["admin"] },
);

export const POST = route(
  async ({ req, user }) => {
    const data = await parseBody(req, expenseSchema);
    const expense = await Expense.create({
      ...data,
      date: data.date ?? new Date(),
      createdBy: user.id,
      createdByName: user.name,
    });
    return ok({ expense }, 201);
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
