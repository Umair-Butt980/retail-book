import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const SaleItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    name: { type: String, required: true },
    /** Frozen with the name, so a later code change doesn't rewrite old bills. */
    sku: { type: String, default: "" },
    unit: { type: String, default: "pcs" },
    qty: { type: Number, required: true, min: 0.001 },
    price: { type: Number, required: true, min: 0 },
    /** Cost at the time of sale — frozen so profit history never shifts. */
    costPrice: { type: Number, required: true, min: 0, default: 0 },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const SaleSchema = new Schema(
  {
    billNo: { type: String, required: true, unique: true },
    date: { type: Date, required: true, default: Date.now, index: true },
    items: { type: [SaleItemSchema], required: true },
    subTotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    total: { type: Number, required: true, min: 0 },
    /** (sale price - cost price) across items, minus the discount. */
    profit: { type: Number, required: true, default: 0 },
    /**
     * How the money handed over came in. "credit" is only ever found on bills
     * written before part payment existed, where it meant nothing was paid;
     * `saleReceived` below reads those correctly.
     */
    paymentMethod: { type: String, enum: ["cash", "card", "bank", "credit"], default: "cash" },
    /**
     * What the customer owed before this bill was written, frozen so a
     * reprinted bill still shows the figure the customer was handed.
     */
    previousBalance: { type: Number, default: 0, min: 0 },
    /**
     * Money handed over at the counter. It settles this bill first and then
     * whatever was owed before, so it can exceed the bill's own total.
     * Anything short of the grand total stays on the customer's credit.
     */
    paidAmount: { type: Number, default: 0, min: 0 },
    /** Set whenever the bill carries a name or phone; walk-in sales leave it null. */
    customer: { type: Schema.Types.ObjectId, ref: "Customer", default: null, index: true },
    customerName: { type: String, trim: true, default: "" },
    customerPhone: { type: String, trim: true, default: "" },
    customerAddress: { type: String, trim: true, default: "" },
    note: { type: String, trim: true, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);

export type SaleDoc = InferSchemaType<typeof SaleSchema>;

export const Sale = (models.Sale as Model<SaleDoc>) || model<SaleDoc>("Sale", SaleSchema);
