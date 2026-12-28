"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArchiveRestore,
  BookOpen,
  Banknote,
  MoreVertical,
  PackageOpen,
  Pencil,
  Plus,
  Search,
  Trash2,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PageHeader, PageShell } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ConfirmDialog } from "@/components/shared/confirm-button";
import {
  EmptyState,
  ErrorState,
  TableSkeleton,
} from "@/components/shared/states";
import {
  ArchivedNotice,
  StatusFilter,
  type ArchiveStatus,
} from "@/components/shared/status-filter";
import {
  ALL_TIME,
  DateRangeFilter,
  dateRangeLabel,
  type DateRange,
} from "@/components/shared/date-range-filter";
import { useDebounced, useFetch } from "@/hooks/use-fetch";
import { api, qs } from "@/lib/client";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { VendorWithBalance } from "@/types";
import { VendorDialog } from "./vendor-dialog";
import { PaymentDialog } from "./payment-dialog";

export function VendorsScreen() {
  const [search, setSearch] = useState("");
  const [range, setRange] = useState<DateRange>(ALL_TIME);
  const [status, setStatus] = useState<ArchiveStatus>("active");
  const debouncedSearch = useDebounced(search, 250);
  const filtered = Boolean(range.from || range.to);

  const { data, loading, error, reload } = useFetch<{
    vendors: VendorWithBalance[];
    totals: {
      payable: number;
      purchased: number;
      sold: number;
      remaining: number;
      revenue: number;
    };
  }>(
    `/api/vendors${qs({
      search: debouncedSearch,
      status,
      from: range.from,
      to: range.to,
    })}`,
  );

  const [editing, setEditing] = useState<VendorWithBalance | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [paying, setPaying] = useState<VendorWithBalance | null>(null);
  const [deleting, setDeleting] = useState<VendorWithBalance | null>(null);

  const vendors = data?.vendors ?? [];
  const refresh = () => void reload({ quiet: true });

  const totals = data?.totals;

  async function restore(vendor: VendorWithBalance) {
    await api(`/api/vendors/${vendor._id}`, {
      method: "PATCH",
      json: { active: true },
    });
    toast.success(`${vendor.name} is back in use`);
    refresh();
  }

  const rowActions = (vendor: VendorWithBalance) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Actions for ${vendor.name}`}
        >
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/vendors/${vendor._id}`}>
            <BookOpen className="size-4" /> Open ledger
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setPaying(vendor)}>
          <Banknote className="size-4" /> Record payment
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            setEditing(vendor);
            setFormOpen(true);
          }}
        >
          <Pencil className="size-4" /> Edit
        </DropdownMenuItem>
        {vendor.active ? (
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setDeleting(vendor)}
          >
            <Trash2 className="size-4" /> Delete
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => void restore(vendor)}>
            <ArchiveRestore className="size-4" /> Restore
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <PageShell>
      <PageHeader
        title="Vendors"
        description="Suppliers you buy from, and what you still owe them."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" /> Add vendor
          </Button>
        }
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <DateRangeFilter value={range} onChange={setRange} />
          <StatusFilter value={status} onChange={setStatus} />
        </div>
        <p className="text-muted-foreground text-xs">
          Bought and sold cover{" "}
          {filtered ? dateRangeLabel(range).toLowerCase() : "all time"}; stock
          left is what is on the shelf now. All values at cost.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Vendors"
          value={String(vendors.filter((v) => v.active).length)}
          icon={Truck}
        />
        <StatCard
          label={filtered ? "Bought in period" : "Goods purchased"}
          value={money(totals?.purchased ?? 0)}
        />
        <StatCard
          label={filtered ? "Sold in period" : "Of that, sold"}
          value={money(totals?.sold ?? 0)}
          hint={filtered ? `Earned ${money(totals?.revenue ?? 0)}` : undefined}
          tone="positive"
        />
        <StatCard
          label="Stock still left"
          value={money(totals?.remaining ?? 0)}
          hint="On the shelf now"
          icon={PackageOpen}
        />
        <StatCard
          label="Total payable"
          value={money(totals?.payable ?? 0)}
          tone={(totals?.payable ?? 0) > 0 ? "warning" : "positive"}
        />
      </div>

      <div className="relative">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input
          placeholder="Search vendor by name or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {status !== "active" ? <ArchivedNotice what="vendors" /> : null}

      <Card className="overflow-hidden py-0">
        {loading && !data ? (
          <TableSkeleton rows={5} cols={4} />
        ) : error ? (
          <ErrorState message={error} />
        ) : vendors.length === 0 ? (
          <EmptyState
            title={
              status === "archived" ? "Nothing archived" : "No vendors yet"
            }
            hint={
              status === "archived"
                ? "Vendors with purchases or payments are archived here instead of being deleted."
                : "Add the suppliers you buy stock from on credit."
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead className="text-right">
                      {filtered ? "Bought in period" : "Goods bought"}
                    </TableHead>
                    <TableHead className="text-right">
                      {filtered ? "Sold in period" : "Sold"}
                    </TableHead>
                    <TableHead className="text-right">Stock left</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendors.map((vendor) => {
                    const basis = filtered
                      ? vendor.goods.purchasedAllTime
                      : vendor.goods.purchased;
                    const soldShare = basis
                      ? Math.round((vendor.goods.sold / basis) * 100)
                      : 0;
                    return (
                      <TableRow
                        key={vendor._id}
                        className={cn(!vendor.active && "opacity-60")}
                      >
                        <TableCell>
                          <Link
                            href={`/vendors/${vendor._id}`}
                            className="font-medium hover:underline"
                          >
                            {vendor.name}
                          </Link>
                          {!vendor.active ? (
                            <Badge variant="secondary" className="ml-2">
                              archived
                            </Badge>
                          ) : null}
                          <p className="text-muted-foreground text-xs">
                            {[vendor.phone, vendor.address]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </p>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(vendor.goods.purchased)}
                          {filtered ? (
                            <p className="text-muted-foreground text-xs">
                              all time {money(vendor.goods.purchasedAllTime)}
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(vendor.goods.sold)}
                          <span className="text-muted-foreground ml-1 text-xs">
                            {soldShare}%
                          </span>
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {money(vendor.goods.remaining)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(vendor.payments + vendor.paidAtPurchase)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-semibold tabular-nums",
                            vendor.balance > 0
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-muted-foreground",
                          )}
                        >
                          {money(vendor.balance)}
                        </TableCell>
                        <TableCell className="text-right">
                          {rowActions(vendor)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y md:hidden">
              {vendors.map((vendor) => (
                <li key={vendor._id} className="flex items-start gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/vendors/${vendor._id}`}
                      className="font-medium hover:underline"
                    >
                      {vendor.name}
                    </Link>
                    <p className="text-muted-foreground text-xs">
                      {vendor.phone || "No phone"}
                    </p>
                    <p
                      className={cn(
                        "mt-1 text-sm font-semibold tabular-nums",
                        vendor.balance > 0
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-muted-foreground",
                      )}
                    >
                      {money(vendor.balance)} outstanding
                    </p>
                    <p className="text-muted-foreground text-xs tabular-nums">
                      Sold {money(vendor.goods.sold)}
                      {filtered
                        ? " in period"
                        : ` of ${money(vendor.goods.purchased)}`}{" "}
                      · {money(vendor.goods.remaining)} left
                    </p>
                  </div>
                  {rowActions(vendor)}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <VendorDialog
        key={`${editing?._id ?? "new"}-${formOpen}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        vendor={editing}
        onSaved={refresh}
      />
      <PaymentDialog
        key={paying?._id ?? "pay"}
        vendor={paying}
        onOpenChange={(open) => !open && setPaying(null)}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting ? `Delete ${deleting.name}?` : ""}
        description="Vendors with purchases or payments are archived instead, so the ledger stays intact."
        onConfirm={async () => {
          if (!deleting) return;
          const result = await api<{ archived?: boolean }>(
            `/api/vendors/${deleting._id}`,
            {
              method: "DELETE",
            },
          );
          refresh();
          if (result.archived)
            toast.info(
              `${deleting.name} has history, so it was archived instead`,
            );
        }}
        successMessage="Vendor removed"
      />
    </PageShell>
  );
}
