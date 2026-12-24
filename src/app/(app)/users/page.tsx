import type { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { UsersScreen } from "./users-screen";

export const metadata: Metadata = { title: "Staff" };

export default async function UsersPage() {
  const user = await getSession();
  return <UsersScreen currentUserId={user?.id ?? ""} />;
}
