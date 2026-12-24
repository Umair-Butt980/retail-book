import { Suspense } from "react";
import type { Metadata } from "next";
import { getShopSettings } from "@/lib/shop";
import { ShopLogo } from "@/components/shop-provider";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

// The shop name and logo come from the database, so this page must render per
// request — prerendering would freeze whatever was set at build time.
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const shop = await getShopSettings();

  return (
    <div className="flex min-h-dvh items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <ShopLogo shop={shop} size="lg" />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{shop.name}</h1>
            <p className="text-muted-foreground mt-1 text-sm">Sign in to open the counter</p>
          </div>
        </div>
        <Suspense>
          <LoginForm />
        </Suspense>
        {shop.phone || shop.address ? (
          <p className="text-muted-foreground mt-6 text-center text-xs">
            {[shop.address, shop.phone].filter(Boolean).join(" · ")}
          </p>
        ) : null}
      </div>
    </div>
  );
}
