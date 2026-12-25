import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/** Money received from a customer against their credit balance. */
const CustomerPaymentSchema = new Schema(
  {
    customer: { type: Schema.Types.ObjectId, ref: "Customer", required: true, index: true },
    customerName: { type: String, default: "" },
    date: { type: Date, required: true, default: Date.now, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: ["cash", "card", "bank", "other"], default: "cash" },
    reference: { type: String, trim: true, default: "" },
    note: { type: String, trim: true, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);

export type CustomerPaymentDoc = InferSchemaType<typeof CustomerPaymentSchema>;

export const CustomerPayment =
  (models.CustomerPayment as Model<CustomerPaymentDoc>) ||
  model<CustomerPaymentDoc>("CustomerPayment", CustomerPaymentSchema);
