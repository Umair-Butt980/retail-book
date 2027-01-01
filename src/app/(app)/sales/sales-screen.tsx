"use client";

import { useState } from "react";
import Link from "next/link";
import { Download, Eye, MoreVertical, Pencil, Receipt, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader, PageShell } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ConfirmDialog } from "@/components/shared/confirm-button";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/shared/states";
import { useDebounced, useFetch } from "@/hooks/use-fetch";
import { api, qs } from "@/lib/client";
import { formatDateTime, money } from "@/lib/format";
import { addDays, dayKey, parseDayKey } from "@/lib/date";
import { downloadSalePdf } from "@/lib/pdf";
import { saleReceived } from "@/lib/sales";
import { useShop } from "@/components/shop-provider";
import type { Sale } from "@/types";

/** How the bill was settled: in full, in part, or not at all. */
function settlementLabel(sale: Sale) {
  const paid = saleReceived(sale);
  if (paid <= 0) return "Credit";
  if (paid >= sale.total) return sale.paymentMethod === "credit" ? "Paid" : sale.paymentMethod;
  return `Part paid (${money(paid)})`;
}

type Response = {
  sales: Sale[];
  totals: { count: number; total: number; profit: number; discount: number };
};

const PRESETS = [
  { key: "today", label: "Today", days: 0 },
  { key: "week", label: "7 days", days: 6 },
  { key: "month", label: "30 days", days: 29 },
  { key: "all", label: "All", days: null },
] as const;

export function SalesScreen({ isAdmin }: { isAdmin: boolean }) {
  const shop = useShop();
  const [search, setSearch] = useState("");
  const [preset, setPreset] = useState<(typeof PRESETS)[number]["key"]>("today");
  const debouncedSearch = useDebounced(search, 250);

  // Captured once so the range doesn't shift mid-session as the clock ticks.
  const [today] = useState(() => dayKey());
  const days = PRESETS.find((p) => p.key === preset)?.days ?? null;
  const from = days === null ? undefined : dayKey(addDays(parseDayKey(today), -days));

  const { data, loading, error, reload } = useFetch<Response>(
    `/api/sales${qs({ search: debouncedSearch, from, limit: 300 })}`,
  );

  const [deleting, setDeleting] = useState<Sale | null>(null);

  const sales = data?.sales ?? [];
  const totals = data?.totals;

  return (
    <PageShell>
      <PageHeader
        title="Sales"
        description={isAdmin ? "Every bill from the counter." : "Bills from your counter."}
        actions={
          <Button asChild>
            <Link href="/pos">
              <Receipt className="size-4" /> New bill
            </Link>
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Bills" value={String(totals?.count ?? 0)} icon={Receipt} />
        <StatCard label="Sales" value={money(totals?.total ?? 0)} />
        {isAdmin ? (
          <StatCard label="Gross profit" value={money(totals?.profit ?? 0)} tone="positive" />
        ) : null}
        <StatCard label="Discounts" value={money(totals?.discount ?? 0)} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            placeholder="Search bill no, customer or item"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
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
          <TableSkeleton rows={6} cols={5} />
        ) : error ? (
          <ErrorState message={error} />
        ) : sales.length === 0 ? (
          <EmptyState title="No bills in this period" hint="Make a sale from the New Bill screen." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Bill</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Items</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    {isAdmin ? <TableHead className="text-right">Profit</TableHead> : null}
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.map((sale) => (
                    <TableRow key={sale._id}>
                      <TableCell className="font-medium">
                        <Link href={`/sales/${sale._id}`} className="hover:underline">
                          {sale.billNo}
                        </Link>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {formatDateTime(sale.date)}
                      </TableCell>
                      <TableCell className="text-sm">{sale.items.length}</TableCell>
                      <TableCell className="text-sm">{sale.customerName || "Walk-in"}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            saleReceived(sale) >= sale.total ? "secondary" : "default"
                          }
                          className="capitalize"
                        >
                          {settlementLabel(sale)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {money(sale.total)}
                      </TableCell>
                      {isAdmin ? (
                        <TableCell className="text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                          {money(sale.profit)}
                        </TableCell>
                      ) : null}
                      <TableCell className="text-right">{rowActions(sale)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y md:hidden">
              {sales.map((sale) => (
                <li key={sale._id} className="flex items-start gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/sales/${sale._id}`} className="font-medium hover:underline">
                      {sale.billNo}
                    </Link>
                    <p className="text-muted-foreground text-xs">{formatDateTime(sale.date)}</p>
                    <p className="text-muted-foreground text-xs">
                      {sale.items.length} item(s) · {sale.customerName || "Walk-in"} ·{" "}
                      {settlementLabel(sale)}
                    </p>
                    <p className="mt-1 font-semibold tabular-nums">{money(sale.total)}</p>
                  </div>
                  {rowActions(sale)}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting ? `Delete bill ${deleting.billNo}?` : ""}
        description="The sold quantities go back into stock. This cannot be undone."
        onConfirm={async () => {
          if (!deleting) return;
          await api(`/api/sales/${deleting._id}`, { method: "DELETE" });
          void reload({ quiet: true });
        }}
        successMessage="Bill deleted and stock restored"
      />
    </PageShell>
  );

  function rowActions(sale: Sale) {
    return (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`Actions for ${sale.billNo}`}>
            <MoreVertical className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link href={`/sales/${sale._id}`}>
              <Eye className="size-4" /> View bill
            </Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => downloadSalePdf(sale, shop)}>
            <Download className="size-4" /> Download PDF
          </DropdownMenuItem>
          {isAdmin ? (
            <DropdownMenuItem asChild>
              <Link href={`/pos?edit=${sale._id}`}>
                <Pencil className="size-4" /> Edit bill
              </Link>
            </DropdownMenuItem>
          ) : null}
          {isAdmin ? (
            <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(sale)}>
              <Trash2 className="size-4" /> Delete
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }
}
