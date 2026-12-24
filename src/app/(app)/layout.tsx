import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

// Every screen behind the login reads the session cookie, so nothing here is static.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getSession();
  // Middleware already guards these routes; this is the belt-and-braces check.
  if (!user) redirect("/login");

  return <AppShell user={user}>{children}</AppShell>;
}
