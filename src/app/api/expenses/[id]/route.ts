import { route, ok, parseBody, notFound } from "@/lib/api";
import { expenseUpdateSchema } from "@/lib/validators";
import { Expense } from "@/models/Expense";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(
  async ({ ctx, req }) => {
    const { id } = await ctx.params;
    const data = await parseBody(req, expenseUpdateSchema);
    const expense = await Expense.findByIdAndUpdate(id, data, { returnDocument: "after" });
    if (!expense) notFound("Expense");
    return ok({ expense });
  },
  { roles: ["admin"] },
);

export const DELETE = route<Ctx>(
  async ({ ctx }) => {
    const { id } = await ctx.params;
    const expense = await Expense.findByIdAndDelete(id);
    if (!expense) notFound("Expense");
    return ok({ deleted: true });
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
