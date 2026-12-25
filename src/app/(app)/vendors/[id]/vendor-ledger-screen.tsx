"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Banknote, Download, PackageOpen, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, PageShell } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/shared/states";
import {
  ALL_TIME,
  DateRangeFilter,
  dateRangeLabel,
  type DateRange,
} from "@/components/shared/date-range-filter";
import { useFetch } from "@/hooks/use-fetch";
import { qs } from "@/lib/client";
import { formatDate, money } from "@/lib/format";
import { downloadVendorLedgerPdf } from "@/lib/pdf";
import { ShopLogo, useShop } from "@/components/shop-provider";
import { cn } from "@/lib/utils";
import type { LedgerEntry, Vendor, VendorGoodsFlow, VendorWithBalance } from "@/types";
import { PaymentDialog } from "../payment-dialog";

type LedgerResponse = {
  vendor: Vendor;
  entries: LedgerEntry[];
  summary: { purchased: number; paid: number; balance: number };
  goods: VendorGoodsFlow;
};

export function VendorLedgerScreen({ vendorId }: { vendorId: string }) {
  const shop = useShop();
  const [range, setRange] = useState<DateRange>(ALL_TIME);
  const filtered = Boolean(range.from || range.to);
  const { data, loading, error, reload } = useFetch<LedgerResponse>(
    `/api/vendors/${vendorId}/ledger${qs({ from: range.from, to: range.to })}`,
  );
  const [paying, setPaying] = useState(false);

  if (loading && !data) {
    return (
      <PageShell>
        <PageHeader title="Vendor ledger" />
        <TableSkeleton rows={6} cols={5} />
      </PageShell>
    );
  }
  if (error) {
    return (
      <PageShell>
        <PageHeader title="Vendor ledger" />
        <ErrorState message={error} />
      </PageShell>
    );
  }
  if (!data) return null;

  const { vendor, entries, summary, goods } = data;

  return (
    <PageShell>
      <div className="print:hidden">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/vendors">
            <ArrowLeft className="size-4" /> All vendors
          </Link>
        </Button>
      </div>

      <PageHeader
        title={vendor.name}
        description={[vendor.phone, vendor.address].filter(Boolean).join(" · ") || "Vendor ledger"}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="size-4" /> Print
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => downloadVendorLedgerPdf(vendor, entries, summary.balance, shop)}
            >
              <Download className="size-4" /> PDF
            </Button>
            <Button size="sm" onClick={() => setPaying(true)}>
              <Banknote className="size-4" /> Pay
            </Button>
          </>
        }
      />

      <div className="print:hidden">
        <DateRangeFilter value={range} onChange={setRange} />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <StatCard
          label={filtered ? "Purchased in period" : "Goods purchased"}
          value={money(summary.purchased)}
        />
        <StatCard label="Total paid" value={money(summary.paid)} />
        <StatCard
          label="Balance owed"
          value={money(summary.balance)}
          tone={summary.balance > 0 ? "warning" : "positive"}
        />
      </div>

      {/* How much of this vendor's stock has actually moved */}
      <Card>
        <CardHeader>
          <CardTitle>Their goods</CardTitle>
          <CardDescription>
            {filtered
              ? `Bought and sold during ${dateRangeLabel(range).toLowerCase()}. "Still in stock" is what is on the shelf right now. Values at cost price.`
              : `How much of what you bought from ${vendor.name} has sold, and what is still on the shelf. Values at cost price.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard
              label={filtered ? "Bought in period" : "Bought"}
              value={money(goods.purchased)}
              hint={filtered ? `All time ${money(goods.purchasedAllTime)}` : undefined}
            />
            <StatCard
              label={filtered ? "Sold in period" : "Sold"}
              value={money(goods.sold)}
              tone="positive"
            />
            <StatCard label="Still in stock" value={money(goods.remaining)} icon={PackageOpen} />
            <StatCard
              label="Earned on the sold goods"
              value={money(goods.revenue)}
              hint={`Profit ${money(goods.profit)}`}
              tone={goods.profit >= 0 ? "positive" : "negative"}
            />
          </div>

          {goods.purchasedAllTime > 0 ? (
            <div>
              <div className="bg-muted flex h-2.5 overflow-hidden rounded-full">
                <div
                  className="bg-emerald-500"
                  style={{
                    width: `${Math.min(((goods.purchasedAllTime - goods.remaining) / goods.purchasedAllTime) * 100, 100)}%`,
                  }}
                />
              </div>
              <p className="text-muted-foreground mt-2 text-xs">
                {money(goods.purchasedAllTime - goods.remaining)} of {money(goods.purchasedAllTime)} sold
                in total — <strong className="text-foreground">{money(goods.remaining)} still to sell</strong>
              </p>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">
              No purchases recorded for this vendor yet.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Print-only header so a printed statement identifies itself */}
      <div className="hidden print:mb-4 print:block">
        <div className="flex items-center gap-2">
          <ShopLogo shop={shop} size="sm" />
          <h1 className="text-lg font-bold">{shop.name}</h1>
        </div>
        <p className="text-sm">Vendor statement — {vendor.name}</p>
      </div>

      <Card className="overflow-hidden py-0">
        {entries.length === 0 ? (
          <EmptyState
            title="Nothing recorded yet"
            hint="Purchases and payments for this vendor will appear here."
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Details</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead className="text-right">Purchased</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                        {formatDate(entry.date)}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{entry.description}</span>
                        <Badge variant="secondary" className="ml-2 capitalize">
                          {entry.kind}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">{entry.reference || "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {entry.debit ? money(entry.debit) : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                        {entry.credit ? money(entry.credit) : "—"}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {money(entry.balance)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y md:hidden">
              {entries.map((entry) => (
                <li key={entry.id} className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{entry.description}</p>
                      <p className="text-muted-foreground text-xs">
                        {formatDate(entry.date)}
                        {entry.reference ? ` · ${entry.reference}` : ""}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 text-sm font-medium tabular-nums",
                        entry.credit ? "text-emerald-600 dark:text-emerald-400" : "text-foreground",
                      )}
                    >
                      {entry.credit ? `- ${money(entry.credit)}` : `+ ${money(entry.debit)}`}
                    </span>
                  </div>
                  <p className="text-muted-foreground mt-1 text-xs tabular-nums">
                    Balance {money(entry.balance)}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <PaymentDialog
        key={paying ? "open" : "closed"}
        vendor={paying ? ({ ...vendor, balance: summary.balance } as VendorWithBalance) : null}
        onOpenChange={(open) => !open && setPaying(false)}
        onSaved={() => void reload({ quiet: true })}
      />
    </PageShell>
  );
}
