/**
 * Client-safe shop identity. The values live in the database and are edited
 * from Settings → Shop; this module only holds the shape and the fallbacks.
 */
export type ShopSettings = {
  name: string;
  /** Logo badge text — the shop's initials. */
  initials: string;
  phone: string;
  address: string;
  billFooter: string;
};

export const DEFAULT_SHOP: ShopSettings = {
  name: process.env.NEXT_PUBLIC_SHOP_NAME || "Retail Book",
  initials: "",
  phone: process.env.NEXT_PUBLIC_SHOP_PHONE || "",
  address: process.env.NEXT_PUBLIC_SHOP_ADDRESS || "",
  billFooter: "Thank you for shopping with us.",
};

/** "Khan General Store" -> "KG". A single word gives its first two letters. */
export function initialsFor(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "RB";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function withInitials(settings: ShopSettings): ShopSettings {
  return { ...settings, initials: settings.initials || initialsFor(settings.name) };
}
