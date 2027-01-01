import { z } from "zod";

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid id");
const money = z.coerce.number().min(0).finite();
const dateish = z.coerce.date();

export const loginSchema = z.object({
  username: z.string().trim().min(1, "Username is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const userCreateSchema = z.object({
  name: z.string().trim().min(2, "Name is too short"),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Username must be at least 3 characters")
    .regex(/^[a-z0-9._-]+$/, "Use letters, numbers, dot, dash or underscore only"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.enum(["admin", "employee"]).default("employee"),
  active: z.boolean().default(true),
});

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2).optional(),
  password: z.string().min(6, "Password must be at least 6 characters").optional(),
  /** Required when changing your own password — never when resetting someone else's. */
  currentPassword: z.string().optional(),
  role: z.enum(["admin", "employee"]).optional(),
  active: z.boolean().optional(),
});

const productFields = z.object({
  name: z.string().trim().min(1, "Product name is required"),
  sku: z.string().trim().toUpperCase().default(""),
  category: z.string().trim().default("General"),
  unit: z.string().trim().default("pcs"),
  costPrice: money.default(0),
  salePrice: money.default(0),
  minPrice: money.default(0),
  stock: z.coerce.number().min(0, "Stock cannot be negative").finite().default(0),
  lowStockAt: money.default(5),
  active: z.boolean().default(true),
});

export const productSchema = productFields;

/**
 * Update schemas are spelled out rather than built with `.partial()`.
 * `.partial()` keeps each field's `.default()`, so a PATCH carrying one key
 * would quietly reset every other field to its default — restoring an archived
 * product would have wiped its stock and prices.
 */
export const productUpdateSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").optional(),
  sku: z.string().trim().toUpperCase().optional(),
  category: z.string().trim().optional(),
  unit: z.string().trim().optional(),
  costPrice: money.optional(),
  salePrice: money.optional(),
  minPrice: money.optional(),
  stock: z.coerce.number().min(0, "Stock cannot be negative").finite().optional(),
  lowStockAt: money.optional(),
  active: z.boolean().optional(),
});

export const stockAdjustSchema = z.object({
  change: z.coerce.number().finite().refine((n) => n !== 0, "Change cannot be zero"),
  note: z.string().trim().default(""),
});

export const vendorSchema = z.object({
  name: z.string().trim().min(1, "Vendor name is required"),
  phone: z.string().trim().default(""),
  address: z.string().trim().default(""),
  openingBalance: money.default(0),
  note: z.string().trim().default(""),
  active: z.boolean().default(true),
});

export const vendorUpdateSchema = z.object({
  name: z.string().trim().min(1, "Vendor name is required").optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  openingBalance: money.optional(),
  note: z.string().trim().optional(),
  active: z.boolean().optional(),
});

const lineItem = z.object({
  product: objectId,
  qty: z.coerce.number().positive("Quantity must be greater than zero"),
  price: money.optional(),
  costPrice: money.optional(),
});

export const saleSchema = z.object({
  /** Number reserved when the bill was opened; re-allocated if already used. */
  billNo: z.string().trim().max(20).optional(),
  items: z.array(lineItem).min(1, "Add at least one item to the bill"),
  discount: money.default(0),
  /** How the money handed over came in; ignored when nothing was paid. */
  paymentMethod: z.enum(["cash", "card", "bank"]).default("cash"),
  /**
   * Money taken at the counter. Left out, the bill is treated as paid in full
   * — the common case, and what every bill written before part payment did.
   */
  paidAmount: money.optional(),
  customerName: z.string().trim().default(""),
  customerPhone: z.string().trim().default(""),
  customerAddress: z.string().trim().default(""),
  note: z.string().trim().default(""),
  date: dateish.optional(),
});

export const purchaseSchema = z.object({
  vendor: objectId,
  invoiceNo: z.string().trim().default(""),
  date: dateish.optional(),
  items: z.array(lineItem).min(1, "Add at least one item to the purchase"),
  paidAmount: money.default(0),
  paymentMethod: z.enum(["cash", "bank", "other"]).default("cash"),
  note: z.string().trim().default(""),
});

export const vendorPaymentSchema = z.object({
  vendor: objectId,
  date: dateish.optional(),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  method: z.enum(["cash", "bank", "cheque", "other"]).default("cash"),
  reference: z.string().trim().default(""),
  note: z.string().trim().default(""),
});

export const expenseSchema = z.object({
  date: dateish.optional(),
  category: z.string().trim().min(1, "Category is required"),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  note: z.string().trim().default(""),
});

export const expenseUpdateSchema = z.object({
  date: dateish.optional(),
  category: z.string().trim().min(1, "Category is required").optional(),
  amount: z.coerce.number().positive("Amount must be greater than zero").optional(),
  note: z.string().trim().optional(),
});

export const customerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required"),
  phone: z.string().trim().default(""),
  address: z.string().trim().default(""),
  openingBalance: money.default(0),
  note: z.string().trim().default(""),
  active: z.boolean().default(true),
});

export const customerUpdateSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").optional(),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  openingBalance: money.optional(),
  note: z.string().trim().optional(),
  active: z.boolean().optional(),
});

export const customerPaymentSchema = z.object({
  customer: objectId,
  date: dateish.optional(),
  amount: z.coerce.number().positive("Amount must be greater than zero"),
  method: z.enum(["cash", "card", "bank", "other"]).default("cash"),
  reference: z.string().trim().default(""),
  note: z.string().trim().default(""),
});

export const settingsSchema = z.object({
  /** Moves the bill sequence, e.g. to carry on from a paper book. */
  nextBillNo: z.coerce.number().int().min(1).max(999_999_999).optional(),
  name: z.string().trim().min(1, "Shop name is required").max(60, "Shop name is too long"),
  initials: z
    .string()
    .trim()
    .toUpperCase()
    .max(3, "Use at most 3 letters")
    .regex(/^[A-Z0-9]*$/, "Letters and numbers only")
    .default(""),
  phone: z.string().trim().max(40).default(""),
  address: z.string().trim().max(240).default(""),
  billFooter: z.string().trim().max(160).default(""),
});

export const dayCloseSchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Day must look like YYYY-MM-DD").optional(),
  openingCash: money.default(0),
  countedCash: money.default(0),
  note: z.string().trim().default(""),
});
