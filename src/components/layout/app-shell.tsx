"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { api, errorMessage } from "@/lib/client";
import { navFor } from "@/components/layout/nav-items";
import { ShopLogo, useShop } from "@/components/shop-provider";
import type { SessionUser } from "@/types";
import { toast } from "sonner";

export function AppShell({ user, children }: { user: SessionUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const shop = useShop();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = navFor(user.role);
  const primary = items.filter((i) => i.primary).slice(0, 5);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST" });
      router.replace("/login");
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  const navLinks = (onNavigate?: () => void) =>
    items.map((item) => {
      const Icon = item.icon;
      return (
        <Link
          key={item.href}
          href={item.href}
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            isActive(item.href)
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <Icon className="size-4 shrink-0" />
          {item.label}
        </Link>
      );
    });

  return (
    <div className="flex min-h-dvh w-full flex-col lg:flex-row">
      {/* Desktop sidebar */}
      <aside className="bg-background sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r lg:flex print:hidden">
        <div className="flex items-center gap-2 px-4 py-4">
          <ShopLogo shop={shop} size="sm" />
          <span className="truncate font-semibold">{shop.name}</span>
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3">{navLinks()}</nav>
        <div className="border-t p-3">
          <div className="mb-2 px-1">
            <p className="truncate text-sm font-medium">{user.name}</p>
            <Badge variant="secondary" className="mt-1 capitalize">
              {user.role}
            </Badge>
          </div>
          <Button variant="ghost" size="sm" className="w-full justify-start" onClick={signOut}>
            <LogOut className="size-4" /> Sign out
          </Button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="bg-background sticky top-0 z-30 flex items-center gap-2 border-b px-3 py-2 lg:hidden print:hidden">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open menu">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="flex w-64 flex-col p-0">
            <SheetHeader className="px-4 py-4">
              <SheetTitle className="flex items-center gap-2">
                <ShopLogo shop={shop} size="sm" /> {shop.name}
              </SheetTitle>
            </SheetHeader>
            <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3">
              {navLinks(() => setMenuOpen(false))}
            </nav>
            <div className="border-t p-3">
              <p className="px-1 text-sm font-medium">{user.name}</p>
              <p className="text-muted-foreground mb-2 px-1 text-xs capitalize">{user.role}</p>
              <Button variant="ghost" size="sm" className="w-full justify-start" onClick={signOut}>
                <LogOut className="size-4" /> Sign out
              </Button>
            </div>
          </SheetContent>
        </Sheet>
        <ShopLogo shop={shop} size="sm" />
        <span className="truncate text-sm font-semibold">{shop.name}</span>
      </header>

      {/* overflow-x-clip keeps a wide table from scrolling the sidebar off-screen */}
      <main className="min-w-0 flex-1 overflow-x-clip pb-20 lg:pb-0 print:overflow-visible print:pb-0">
        {children}
      </main>

      {/* Phone bottom bar — the counter's main navigation */}
      <nav className="bg-background fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t lg:hidden print:hidden">
        {primary.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex flex-col items-center gap-1 py-2 text-[11px] font-medium",
                isActive(item.href) ? "text-primary" : "text-muted-foreground",
              )}
            >
              <Icon className="size-5" />
              {item.short}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
