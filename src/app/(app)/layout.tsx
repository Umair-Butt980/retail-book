import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getShopSettings } from "@/lib/shop";
import { AppShell } from "@/components/layout/app-shell";
import { ShopProvider } from "@/components/shop-provider";

// Every screen behind the login reads the session cookie, so nothing here is static.
export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getSession();
  // Middleware already guards these routes; this is the belt-and-braces check.
  if (!user) redirect("/login");

  const shop = await getShopSettings();

  return (
    <ShopProvider value={shop}>
      <AppShell user={user}>{children}</AppShell>
    </ShopProvider>
  );
}
