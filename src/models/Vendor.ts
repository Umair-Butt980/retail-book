import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const VendorSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    phone: { type: String, trim: true, default: "" },
    address: { type: String, trim: true, default: "" },
    /** Amount already owed to this vendor before the shop started using the app. */
    openingBalance: { type: Number, default: 0 },
    note: { type: String, trim: true, default: "" },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export type VendorDoc = InferSchemaType<typeof VendorSchema>;

export const Vendor = (models.Vendor as Model<VendorDoc>) || model<VendorDoc>("Vendor", VendorSchema);
