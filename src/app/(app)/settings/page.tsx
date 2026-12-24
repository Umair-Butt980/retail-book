import type { Metadata } from "next";
import { getShopSettings } from "@/lib/shop";
import { SettingsScreen } from "./settings-screen";

export const metadata: Metadata = { title: "Shop settings" };

export default async function SettingsPage() {
  const shop = await getShopSettings();
  return <SettingsScreen initialShop={shop} />;
}
