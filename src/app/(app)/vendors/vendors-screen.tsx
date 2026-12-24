"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { BookOpen, Banknote, MoreVertical, Pencil, Plus, Search, Trash2, Truck } from "lucide-react";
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
import { money, round2 } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { VendorWithBalance } from "@/types";
import { VendorDialog } from "./vendor-dialog";
import { PaymentDialog } from "./payment-dialog";

export function VendorsScreen() {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 250);

  const { data, loading, error, reload } = useFetch<{
    vendors: VendorWithBalance[];
    totalPayable: number;
  }>(`/api/vendors${qs({ search: debouncedSearch, includeInactive: 1 })}`);

  const [editing, setEditing] = useState<VendorWithBalance | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [paying, setPaying] = useState<VendorWithBalance | null>(null);
  const [deleting, setDeleting] = useState<VendorWithBalance | null>(null);

  const vendors = data?.vendors ?? [];
  const refresh = () => void reload({ quiet: true });

  const paidThisPeriod = round2(vendors.reduce((sum, v) => sum + v.payments, 0));
  const totalPurchased = round2(vendors.reduce((sum, v) => sum + v.purchased, 0));

  const rowActions = (vendor: VendorWithBalance) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Actions for ${vendor.name}`}>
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
        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(vendor)}>
          <Trash2 className="size-4" /> Delete
        </DropdownMenuItem>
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Vendors" value={String(vendors.filter((v) => v.active).length)} icon={Truck} />
        <StatCard
          label="Total payable"
          value={money(data?.totalPayable ?? 0)}
          tone={(data?.totalPayable ?? 0) > 0 ? "warning" : "positive"}
        />
        <StatCard label="Goods purchased" value={money(totalPurchased)} />
        <StatCard label="Payments made" value={money(paidThisPeriod)} />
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

      <Card className="overflow-hidden py-0">
        {loading && !data ? (
          <TableSkeleton rows={5} cols={4} />
        ) : error ? (
          <ErrorState message={error} />
        ) : vendors.length === 0 ? (
          <EmptyState title="No vendors yet" hint="Add the suppliers you buy stock from on credit." />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="text-right">Purchased</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendors.map((vendor) => (
                    <TableRow key={vendor._id} className={cn(!vendor.active && "opacity-60")}>
                      <TableCell>
                        <Link href={`/vendors/${vendor._id}`} className="font-medium hover:underline">
                          {vendor.name}
                        </Link>
                        {!vendor.active ? (
                          <Badge variant="secondary" className="ml-2">
                            archived
                          </Badge>
                        ) : null}
                        {vendor.address ? (
                          <p className="text-muted-foreground text-xs">{vendor.address}</p>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">{vendor.phone || "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{money(vendor.purchased)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {money(vendor.payments + vendor.paidAtPurchase)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right font-semibold tabular-nums",
                          vendor.balance > 0 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground",
                        )}
                      >
                        {money(vendor.balance)}
                      </TableCell>
                      <TableCell className="text-right">{rowActions(vendor)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y md:hidden">
              {vendors.map((vendor) => (
                <li key={vendor._id} className="flex items-start gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/vendors/${vendor._id}`} className="font-medium hover:underline">
                      {vendor.name}
                    </Link>
                    <p className="text-muted-foreground text-xs">{vendor.phone || "No phone"}</p>
                    <p
                      className={cn(
                        "mt-1 text-sm font-semibold tabular-nums",
                        vendor.balance > 0 ? "text-amber-600 dark:text-amber-400" : "text-muted-foreground",
                      )}
                    >
                      {money(vendor.balance)} outstanding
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
          const result = await api<{ archived?: boolean }>(`/api/vendors/${deleting._id}`, {
            method: "DELETE",
          });
          refresh();
          if (result.archived) toast.info(`${deleting.name} has history, so it was archived instead`);
        }}
        successMessage="Vendor removed"
      />
    </PageShell>
  );
}
