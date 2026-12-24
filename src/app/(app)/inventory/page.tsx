import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { InventoryScreen } from "./inventory-screen";

export const metadata: Metadata = { title: "Inventory" };

export default async function InventoryPage() {
  const user = await getSession();
  return <InventoryScreen isAdmin={user?.role === "admin"} />;
}
