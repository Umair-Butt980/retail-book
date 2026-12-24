import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** One record per business day, written when the counter is closed. */
const DayCloseSchema = new Schema(
  {
    /** Local calendar day, stored as YYYY-MM-DD so it never drifts with timezones. */
    day: { type: String, required: true, unique: true },
    openingCash: { type: Number, default: 0 },
    countedCash: { type: Number, default: 0 },
    note: { type: String, trim: true, default: "" },
    /** Snapshot of the day's numbers at closing time. */
    totals: {
      salesCount: { type: Number, default: 0 },
      salesTotal: { type: Number, default: 0 },
      cashSales: { type: Number, default: 0 },
      grossProfit: { type: Number, default: 0 },
      expenses: { type: Number, default: 0 },
      netProfit: { type: Number, default: 0 },
      vendorPayments: { type: Number, default: 0 },
      purchases: { type: Number, default: 0 },
      expectedCash: { type: Number, default: 0 },
      cashDifference: { type: Number, default: 0 },
    },
    closedBy: { type: Schema.Types.ObjectId, ref: "User" },
    closedByName: { type: String, default: "" },
    closedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export type DayCloseDoc = InferSchemaType<typeof DayCloseSchema>;

export const DayClose =
  (models.DayClose as Model<DayCloseDoc>) || model<DayCloseDoc>("DayClose", DayCloseSchema);
