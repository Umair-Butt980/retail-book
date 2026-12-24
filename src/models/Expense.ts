import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

export const EXPENSE_CATEGORIES = [
  "Rent",
  "Utilities",
  "Salary",
  "Transport",
  "Supplies",
  "Maintenance",
  "Food & Tea",
  "Misc",
] as const;

const ExpenseSchema = new Schema(
  {
    date: { type: Date, required: true, default: Date.now, index: true },
    category: { type: String, required: true, default: "Misc" },
    amount: { type: Number, required: true, min: 0.01 },
    note: { type: String, trim: true, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);

export type ExpenseDoc = InferSchemaType<typeof ExpenseSchema>;

export const Expense =
  (models.Expense as Model<ExpenseDoc>) || model<ExpenseDoc>("Expense", ExpenseSchema);
