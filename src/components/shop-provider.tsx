"use client";

import { createContext, useContext } from "react";
import { DEFAULT_SHOP, withInitials, type ShopSettings } from "@/lib/shop-config";
import { cn } from "@/lib/utils";

const ShopContext = createContext<ShopSettings>(withInitials(DEFAULT_SHOP));

/** Makes the shop identity available to every client screen and bill. */
export function ShopProvider({ value, children }: { value: ShopSettings; children: React.ReactNode }) {
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export function useShop() {
  return useContext(ShopContext);
}

const SIZES = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-14 text-lg",
} as const;

/** The shop "logo": its initials in a solid badge. */
export function ShopLogo({
  shop,
  size = "md",
  className,
}: {
  shop: ShopSettings;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "bg-primary text-primary-foreground inline-flex shrink-0 items-center justify-center rounded-lg font-bold tracking-tight",
        SIZES[size],
        className,
      )}
      aria-hidden
    >
      {shop.initials}
    </span>
  );
}
