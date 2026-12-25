import { Schema, model, models, type InferSchemaType, type Model } from "mongoose";

const ProductSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    sku: { type: String, trim: true, uppercase: true, default: "" },
    category: { type: String, trim: true, default: "General", index: true },
    unit: { type: String, trim: true, default: "pcs" },
    costPrice: { type: Number, required: true, min: 0, default: 0 },
    salePrice: { type: Number, required: true, min: 0, default: 0 },
    /**
     * Price guard rails for the counter. Zero means "no limit", so a shop that
     * doesn't care is unaffected.
     */
    minPrice: { type: Number, default: 0, min: 0 },
    maxPrice: { type: Number, default: 0, min: 0 },
    // Hard floor: an empty shelf is zero, never less.
    stock: { type: Number, required: true, default: 0, min: [0, "Stock cannot go below zero"] },
    lowStockAt: { type: Number, default: 5, min: 0 },
    active: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

// SKU is optional, but must be unique when present.
ProductSchema.index(
  { sku: 1 },
  { unique: true, partialFilterExpression: { sku: { $type: "string", $gt: "" } } },
);

export type ProductDoc = InferSchemaType<typeof ProductSchema>;

export const Product = (models.Product as Model<ProductDoc>) || model<ProductDoc>("Product", ProductSchema);
