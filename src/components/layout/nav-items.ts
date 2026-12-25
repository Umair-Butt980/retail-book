import {
  BarChart3,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Receipt,
  ScrollText,
  Settings,
  ShoppingCart,
  Truck,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import type { Role } from "@/types";

export type NavItem = {
  href: string;
  label: string;
  short: string;
  icon: typeof LayoutDashboard;
  roles: Role[];
  /** Shown in the phone bottom bar. */
  primary?: boolean;
};

export const NAV_ITEMS: NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    short: "Home",
    icon: LayoutDashboard,
    roles: ["admin"],
    primary: true,
  },
  { href: "/pos", label: "New Bill", short: "Bill", icon: ShoppingCart, roles: ["admin", "employee"], primary: true },
  { href: "/sales", label: "Sales", short: "Sales", icon: Receipt, roles: ["admin", "employee"], primary: true },
  { href: "/inventory", label: "Inventory", short: "Stock", icon: Boxes, roles: ["admin", "employee"], primary: true },
  {
    href: "/customers",
    label: "Customers",
    short: "People",
    icon: UserRound,
    roles: ["admin", "employee"],
    primary: true,
  },
  { href: "/vendors", label: "Vendors", short: "Vendors", icon: Truck, roles: ["admin", "employee"] },
  {
    href: "/purchases",
    label: "Purchases",
    short: "Buy",
    icon: ClipboardList,
    roles: ["admin", "employee"],
  },
  { href: "/expenses", label: "Expenses", short: "Expenses", icon: Wallet, roles: ["admin"] },
  { href: "/day-close", label: "Day Close", short: "Close", icon: ScrollText, roles: ["admin"] },
  { href: "/reports", label: "Reports", short: "Reports", icon: BarChart3, roles: ["admin"] },
  { href: "/users", label: "Staff", short: "Staff", icon: Users, roles: ["admin"] },
  { href: "/settings", label: "Shop settings", short: "Shop", icon: Settings, roles: ["admin"] },
];

export function navFor(role: Role) {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
