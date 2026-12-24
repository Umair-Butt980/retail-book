/**
 * Single-store configuration. Override in .env.local if needed — there is no
 * settings screen by design.
 */
export const SHOP = {
  name: process.env.NEXT_PUBLIC_SHOP_NAME || "Retail Book",
  phone: process.env.NEXT_PUBLIC_SHOP_PHONE || "",
  address: process.env.NEXT_PUBLIC_SHOP_ADDRESS || "",
  currency: process.env.NEXT_PUBLIC_CURRENCY || "Rs",
};
