import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const PurchaseItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    unit: { type: String, default: "pcs" },
    qty: { type: Number, required: true, min: 0.001 },
    costPrice: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const PurchaseSchema = new Schema(
  {
    vendor: { type: Schema.Types.ObjectId, ref: "Vendor", required: true, index: true },
    vendorName: { type: String, default: "" },
    invoiceNo: { type: String, trim: true, default: "" },
    date: { type: Date, required: true, default: Date.now, index: true },
    items: { type: [PurchaseItemSchema], required: true },
    total: { type: Number, required: true, min: 0 },
    /** Paid on the spot. Anything left becomes vendor credit. */
    paidAmount: { type: Number, default: 0, min: 0 },
    /** How that payment was made — only cash comes out of the till. */
    paymentMethod: { type: String, enum: ["cash", "bank", "other"], default: "cash" },
    note: { type: String, trim: true, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);

export type PurchaseDoc = InferSchemaType<typeof PurchaseSchema>;

export const Purchase =
  (models.Purchase as Model<PurchaseDoc>) || model<PurchaseDoc>("Purchase", PurchaseSchema);
