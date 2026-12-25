import type { Metadata } from "next";
import { getShopSettings } from "@/lib/shop";
import { connectDB } from "@/lib/db";
import { peekBillNo } from "@/models/Counter";
import { SettingsScreen } from "./settings-screen";

export const metadata: Metadata = { title: "Shop settings" };

export default async function SettingsPage() {
  const shop = await getShopSettings();
  await connectDB();
  const nextBillNo = await peekBillNo();
  return <SettingsScreen initialShop={shop} initialNextBillNo={nextBillNo} />;
}
