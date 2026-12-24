import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const VendorPaymentSchema = new Schema(
  {
    vendor: { type: Schema.Types.ObjectId, ref: "Vendor", required: true, index: true },
    vendorName: { type: String, default: "" },
    date: { type: Date, required: true, default: Date.now, index: true },
    amount: { type: Number, required: true, min: 0.01 },
    method: { type: String, enum: ["cash", "bank", "cheque", "other"], default: "cash" },
    reference: { type: String, trim: true, default: "" },
    note: { type: String, trim: true, default: "" },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    createdByName: { type: String, default: "" },
  },
  { timestamps: true },
);

export type VendorPaymentDoc = InferSchemaType<typeof VendorPaymentSchema>;

export const VendorPayment =
  (models.VendorPayment as Model<VendorPaymentDoc>) ||
  model<VendorPaymentDoc>("VendorPayment", VendorPaymentSchema);
