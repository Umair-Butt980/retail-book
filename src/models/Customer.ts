import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const CustomerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    phone: { type: String, trim: true, default: "", index: true },
    address: { type: String, trim: true, default: "" },
    /** Credit the customer already owed before the shop started using the app. */
    openingBalance: { type: Number, default: 0, min: 0 },
    note: { type: String, trim: true, default: "" },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

export type CustomerDoc = InferSchemaType<typeof CustomerSchema>;

export const Customer =
  (models.Customer as Model<CustomerDoc>) || model<CustomerDoc>("Customer", CustomerSchema);

/**
 * Customers are identified by phone where there is one, falling back to a
 * case-insensitive name. Keeps the counter from creating "Ali" three times.
 */
export async function findOrCreateCustomer(name: string, phone: string) {
  const cleanName = name.trim();
  const cleanPhone = phone.trim();
  if (!cleanName && !cleanPhone) return null;

  const existing = await Customer.findOne(
    cleanPhone
      ? { phone: cleanPhone }
      : { name: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i") },
  );

  if (existing) {
    // Fill in details the counter picked up on a later visit.
    if (!existing.phone && cleanPhone) existing.phone = cleanPhone;
    if (cleanName && existing.name !== cleanName && !existing.name) existing.name = cleanName;
    if (existing.isModified()) await existing.save();
    return existing;
  }

  return Customer.create({ name: cleanName || cleanPhone, phone: cleanPhone });
}
