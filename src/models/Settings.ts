import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

/**
 * One row, always `_id: "shop"`. A single-store app has exactly one identity,
 * so there is no reason to key this by anything else.
 */
const SettingsSchema = new Schema(
  {
    _id: { type: String, default: "shop" },
    name: { type: String, required: true, trim: true, default: "Retail Book" },
    /** Shown as the logo badge. Derived from the name unless the owner sets it. */
    initials: { type: String, trim: true, uppercase: true, maxlength: 3, default: "" },
    phone: { type: String, trim: true, default: "" },
    /** May span several lines — printed as-is at the foot of a bill. */
    address: { type: String, trim: true, default: "" },
    /** Printed at the bottom of every bill. */
    billFooter: { type: String, trim: true, default: "Thank you for shopping with us." },
  },
  { timestamps: true, _id: false },
);

export type SettingsDoc = InferSchemaType<typeof SettingsSchema>;

export const Settings =
  (models.Settings as Model<SettingsDoc>) || model<SettingsDoc>("Settings", SettingsSchema);
