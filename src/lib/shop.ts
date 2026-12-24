import "server-only";
import { connectDB } from "@/lib/db";
import { Settings } from "@/models/Settings";
import { DEFAULT_SHOP, withInitials, type ShopSettings } from "@/lib/shop-config";

export type { ShopSettings };

/**
 * Reads the shop identity for server components. Never throws — a shop that
 * cannot reach its database should still be able to render a login screen.
 */
export async function getShopSettings(): Promise<ShopSettings> {
  try {
    await connectDB();
    const doc = await Settings.findById("shop").lean();
    if (!doc) return withInitials(DEFAULT_SHOP);
    return withInitials({
      name: doc.name,
      initials: doc.initials,
      phone: doc.phone,
      address: doc.address,
      billFooter: doc.billFooter,
    });
  } catch {
    return withInitials(DEFAULT_SHOP);
  }
}
