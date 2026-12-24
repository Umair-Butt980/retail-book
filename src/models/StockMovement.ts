import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** Audit trail for every change to a product's stock. */
const StockMovementSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    productName: { type: String, default: "" },
    /** Signed change: +10 received, -3 sold. */
    change: { type: Number, required: true },
    balanceAfter: { type: Number, required: true },
    reason: {
      type: String,
      enum: ["purchase", "sale", "adjustment", "sale-reverted", "purchase-reverted", "opening"],
      required: true,
    },
    refModel: { type: String, default: "" },
    refId: { type: Schema.Types.ObjectId, default: null },
    note: { type: String, default: "" },
    date: { type: Date, default: Date.now, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);

export type StockMovementDoc = InferSchemaType<typeof StockMovementSchema>;

export const StockMovement =
  (models.StockMovement as Model<StockMovementDoc>) ||
  model<StockMovementDoc>("StockMovement", StockMovementSchema);
