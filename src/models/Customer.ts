import {
  Schema,
  model,
  models,
  type InferSchemaType,
  type Model,
} from "mongoose";

/**
 * Phone numbers get written a dozen ways — 0300-1234567, 0300 1234567,
 * +92 300 1234567. Matching on the digits alone makes them the same customer.
 * A leading country code is dropped so a local and an international spelling
 * of one number still meet.
 */
export function phoneKeyOf(phone: string) {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return "";
  // 0300xxxxxxx and 92300xxxxxxx are the same line.
  const local = digits.replace(/^(?:0092|92)(?=\d{10}$)/, "0");
  return local.startsWith("0") ? local : `0${local}`;
}

/**
 * The digits to look for when someone types part of a number into a search
 * box. A leading zero or country code is dropped so "+92 300", "0300" and
 * "300" all reach the same customer.
 */
export function phoneSearchDigits(text: string) {
  return (text ?? "").replace(/\D/g, "").replace(/^(?:0092|92|0)/, "");
}

const CustomerSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    phone: { type: String, trim: true, default: "" },
    /** Digits-only form of `phone`, used to recognise a returning customer. */
    phoneKey: { type: String, trim: true, default: "", index: true },
    address: { type: String, trim: true, default: "" },
    /** Credit the customer already owed before the shop started using the app. */
    openingBalance: { type: Number, default: 0, min: 0 },
    note: { type: String, trim: true, default: "" },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

// Keep the lookup key in step whenever the phone is written.
CustomerSchema.pre("save", function syncPhoneKey() {
  if (this.isModified("phone")) this.phoneKey = phoneKeyOf(this.phone ?? "");
});

export type CustomerDoc = InferSchemaType<typeof CustomerSchema>;

export const Customer =
  (models.Customer as Model<CustomerDoc>) ||
  model<CustomerDoc>("Customer", CustomerSchema);

/** Escapes a value so it can sit inside a regular expression literally. */
function literal(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Finds the customer a bill belongs to, or creates one. A phone number
 * identifies them where there is one; otherwise the name is matched
 * case-insensitively, which at least stops "ali", "Ali" and "ALI" becoming
 * three people.
 */
export async function findOrCreateCustomer(
  name: string,
  phone: string,
  address = "",
) {
  const cleanName = name.trim();
  const cleanPhone = phone.trim();
  const cleanAddress = address.trim();
  if (!cleanName && !cleanPhone) return null;

  const key = phoneKeyOf(cleanPhone);
  const existing = await Customer.findOne(
    key
      ? { phoneKey: key }
      : { name: new RegExp(`^${literal(cleanName)}$`, "i") },
  );

  if (existing) {
    // Fill in details the counter picked up on a later visit.
    if (!existing.phone && cleanPhone) existing.phone = cleanPhone;
    if (!existing.name && cleanName) existing.name = cleanName;
    if (!existing.address && cleanAddress) existing.address = cleanAddress;
    if (existing.isModified()) await existing.save();
    return existing;
  }

  return Customer.create({
    name: cleanName || cleanPhone,
    phone: cleanPhone,
    phoneKey: key,
    address: cleanAddress,
  });
}
