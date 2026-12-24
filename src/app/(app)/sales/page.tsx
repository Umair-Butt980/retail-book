import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { SalesScreen } from "./sales-screen";

export const metadata: Metadata = { title: "Sales" };

export default async function SalesPage() {
  const user = await getSession();
  return <SalesScreen isAdmin={user?.role === "admin"} />;
}
