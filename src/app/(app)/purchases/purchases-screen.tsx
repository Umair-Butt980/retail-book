"use client";

import { useState } from "react";
import { ClipboardList, MoreVertical, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, PageShell } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ConfirmDialog } from "@/components/shared/confirm-button";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/shared/states";
import { useFetch } from "@/hooks/use-fetch";
import { api, qs } from "@/lib/client";
import { formatDate, money } from "@/lib/format";
import { addDays, dayKey, parseDayKey } from "@/lib/date";
import type { Product, Purchase, Vendor, VendorWithBalance } from "@/types";
import { PurchaseDialog } from "./purchase-dialog";

const PRESETS = [
  { key: "week", label: "7 days", days: 6 },
  { key: "month", label: "30 days", days: 29 },
  { key: "all", label: "All", days: null },
] as const;

export function PurchasesScreen() {
  const [preset, setPreset] = useState<(typeof PRESETS)[number]["key"]>("month");
  const [vendorFilter, setVendorFilter] = useState("all");
  const [today] = useState(() => dayKey());

  const days = PRESETS.find((p) => p.key === preset)?.days ?? null;
  const from = days === null ? undefined : dayKey(addDays(parseDayKey(today), -days));

  const { data, loading, error, reload } = useFetch<{
    purchases: Purchase[];
    totals: { count: number; total: number; paid: number; credit: number };
  }>(`/api/purchases${qs({ from, vendor: vendorFilter === "all" ? undefined : vendorFilter, limit: 300 })}`);

  const { data: vendorData } = useFetch<{ vendors: VendorWithBalance[] }>("/api/vendors");
  const { data: productData, reload: reloadProducts } = useFetch<{ products: Product[] }>(
    "/api/products?limit=500",
  );

  const [editing, setEditing] = useState<Purchase | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Purchase | null>(null);

  const purchases = data?.purchases ?? [];
  const vendors: Vendor[] = vendorData?.vendors ?? [];
  const products = productData?.products ?? [];

  const refresh = () => void reload({ quiet: true });

  const rowActions = (purchase: Purchase) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Purchase actions">
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onSelect={() => {
            setEditing(purchase);
            setFormOpen(true);
          }}
        >
          <Pencil className="size-4" /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(purchase)}>
          <Trash2 className="size-4" /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <PageShell>
      <PageHeader
        title="Purchases"
        description="Stock received from vendors, paid or on credit."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
            disabled={vendors.length === 0}
          >
            <Plus className="size-4" /> Record purchase
          </Button>
        }
      />

      {vendors.length === 0 ? (
        <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm dark:border-amber-900 dark:bg-amber-950">
          Add a vendor first — purchases are always linked to the supplier they came from.
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Purchases" value={String(data?.totals.count ?? 0)} icon={ClipboardList} />
        <StatCard label="Total value" value={money(data?.totals.total ?? 0)} />
        <StatCard label="Paid on the spot" value={money(data?.totals.paid ?? 0)} />
        <StatCard
          label="Taken on credit"
          value={money(data?.totals.credit ?? 0)}
          tone={(data?.totals.credit ?? 0) > 0 ? "warning" : "default"}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Select value={vendorFilter} onValueChange={setVendorFilter}>
          <SelectTrigger className="w-[200px]">
            <SelectValue placeholder="Vendor" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All vendors</SelectItem>
            {vendors.map((vendor) => (
              <SelectItem key={vendor._id} value={vendor._id}>
                {vendor.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <div className="flex gap-1">
          {PRESETS.map((p) => (
            <Button
              key={p.key}
              size="sm"
              variant={preset === p.key ? "default" : "outline"}
              onClick={() => setPreset(p.key)}
            >
              {p.label}
            </Button>
          ))}
        </div>
      </div>

      <Card className="overflow-hidden py-0">
        {loading && !data ? (
          <TableSkeleton rows={5} cols={5} />
        ) : error ? (
          <ErrorState message={error} />
        ) : purchases.length === 0 ? (
          <EmptyState title="No purchases in this period" hint="Record stock as it arrives from a vendor." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">On credit</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {purchases.map((purchase) => {
                    const credit = purchase.total - purchase.paidAmount;
                    return (
                      <TableRow key={purchase._id}>
                        <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                          {formatDate(purchase.date)}
                        </TableCell>
                        <TableCell className="font-medium">{purchase.vendorName}</TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {purchase.invoiceNo || "—"}
                        </TableCell>
                        <TableCell className="text-sm">{purchase.items.length}</TableCell>
                        <TableCell className="text-right tabular-nums">{money(purchase.total)}</TableCell>
                        <TableCell className="text-right tabular-nums">{money(purchase.paidAmount)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {credit > 0 ? (
                            <Badge variant="secondary" className="tabular-nums">
                              {money(credit)}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right">{rowActions(purchase)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y md:hidden">
              {purchases.map((purchase) => (
                <li key={purchase._id} className="flex items-start gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{purchase.vendorName}</p>
                    <p className="text-muted-foreground text-xs">
                      {formatDate(purchase.date)} · {purchase.items.length} item(s)
                      {purchase.invoiceNo ? ` · ${purchase.invoiceNo}` : ""}
                    </p>
                    <p className="mt-1 text-sm tabular-nums">
                      {money(purchase.total)}
                      <span className="text-muted-foreground">
                        {" "}
                        · paid {money(purchase.paidAmount)}
                      </span>
                    </p>
                  </div>
                  {rowActions(purchase)}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <PurchaseDialog
        key={`${editing?._id ?? "new"}-${formOpen}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        purchase={editing}
        vendors={vendors}
        products={products}
        onSaved={refresh}
        onProductsChanged={() => void reloadProducts({ quiet: true })}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this purchase?"
        description="The received quantities are taken back out of stock and the vendor balance is recalculated."
        onConfirm={async () => {
          if (!deleting) return;
          await api(`/api/purchases/${deleting._id}`, { method: "DELETE" });
          refresh();
        }}
        successMessage="Purchase deleted"
      />
    </PageShell>
  );
}
