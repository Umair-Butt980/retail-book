import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { DashboardScreen } from "./dashboard-screen";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await getSession();
  return <DashboardScreen userName={user?.name ?? ""} />;
}
