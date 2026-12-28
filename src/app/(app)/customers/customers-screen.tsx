"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  ArchiveRestore,
  BookOpen,
  HandCoins,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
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
import { useDebounced, useFetch } from "@/hooks/use-fetch";
import { api, qs } from "@/lib/client";
import { formatDate, money } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CustomerWithTotals } from "@/types";
import { CustomerDialog } from "./customer-dialog";
import { ReceivePaymentDialog } from "./receive-payment-dialog";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "credit", label: "Credit customers" },
  { key: "owing", label: "Owing now" },
  { key: "cash", label: "Cash only" },
] as const;

type Response = {
  customers: CustomerWithTotals[];
  summary: {
    count: number;
    billed: number;
    onCredit: number;
    received: number;
    outstanding: number;
    owingCount: number;
  };
};

export function CustomersScreen() {
  const [search, setSearch] = useState("");
  const [type, setType] = useState<(typeof FILTERS)[number]["key"]>("all");
  const [status, setStatus] = useState<ArchiveStatus>("active");
  const debouncedSearch = useDebounced(search, 250);

  const { data, loading, error, reload } = useFetch<Response>(
    `/api/customers${qs({ search: debouncedSearch, type, status })}`,
  );

  const [editing, setEditing] = useState<CustomerWithTotals | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [receiving, setReceiving] = useState<CustomerWithTotals | null>(null);
  const [deleting, setDeleting] = useState<CustomerWithTotals | null>(null);

  const customers = data?.customers ?? [];
  const summary = data?.summary;
  const refresh = () => void reload({ quiet: true });

  async function restore(customer: CustomerWithTotals) {
    await api(`/api/customers/${customer._id}`, {
      method: "PATCH",
      json: { active: true },
    });
    toast.success(`${customer.name} is back in use`);
    refresh();
  }

  const rowActions = (customer: CustomerWithTotals) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Actions for ${customer.name}`}
        >
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <Link href={`/customers/${customer._id}`}>
            <BookOpen className="size-4" /> Open statement
          </Link>
        </DropdownMenuItem>
        {customer.balance > 0 ? (
          <DropdownMenuItem onSelect={() => setReceiving(customer)}>
            <HandCoins className="size-4" /> Receive payment
          </DropdownMenuItem>
        ) : null}
        <DropdownMenuItem
          onSelect={() => {
            setEditing(customer);
            setFormOpen(true);
          }}
        >
          <Pencil className="size-4" /> Edit
        </DropdownMenuItem>
        {customer.active ? (
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setDeleting(customer)}
          >
            <Trash2 className="size-4" /> Delete
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => void restore(customer)}>
            <ArchiveRestore className="size-4" /> Restore
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  /** Cash / credit / both, based on how their bills were actually settled. */
  const payLabel = (customer: CustomerWithTotals) => {
    if (customer.creditBilled > 0 && customer.paidUpfront > 0) {
      return <Badge variant="secondary">Cash &amp; credit</Badge>;
    }
    if (customer.creditBilled > 0) return <Badge>Credit</Badge>;
    if (customer.bills > 0) return <Badge variant="secondary">Cash</Badge>;
    return <span className="text-muted-foreground text-xs">No bills yet</span>;
  };

  return (
    <PageShell>
      <PageHeader
        title="Customers"
        description="Who buys from you, how they pay, and what is still owed."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" /> Add customer
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard
          label="Customers"
          value={String(summary?.count ?? 0)}
          icon={Users}
        />
        <StatCard label="Total billed" value={money(summary?.billed ?? 0)} />
        <StatCard
          label="Taken on credit"
          value={money(summary?.onCredit ?? 0)}
        />
        <StatCard
          label="Payments received"
          value={money(summary?.received ?? 0)}
          tone="positive"
        />
        <StatCard
          label="Still owed to you"
          value={money(summary?.outstanding ?? 0)}
          hint={`${summary?.owingCount ?? 0} customer(s)`}
          tone={(summary?.outstanding ?? 0) > 0 ? "warning" : "positive"}
          icon={HandCoins}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            placeholder="Search by name or phone"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <StatusFilter value={status} onChange={setStatus} />
        <div className="flex gap-1">
          {FILTERS.map((filter) => (
            <Button
              key={filter.key}
              size="sm"
              variant={type === filter.key ? "default" : "outline"}
              onClick={() => setType(filter.key)}
            >
              {filter.label}
            </Button>
          ))}
        </div>
      </div>

      {status !== "active" ? <ArchivedNotice what="customers" /> : null}

      <Card className="overflow-hidden py-0">
        {loading && !data ? (
          <TableSkeleton rows={5} cols={5} />
        ) : error ? (
          <ErrorState message={error} />
        ) : customers.length === 0 ? (
          <EmptyState
            title={
              status === "archived" ? "Nothing archived" : "No customers here"
            }
            hint={
              status === "archived"
                ? "Customers with bills are archived here instead of being deleted."
                : "Customers are added automatically when you put a name or phone on a bill."
            }
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Pays by</TableHead>
                    <TableHead className="text-right">Bills</TableHead>
                    <TableHead className="text-right">Total billed</TableHead>
                    <TableHead className="text-right">On credit</TableHead>
                    <TableHead className="text-right">Received</TableHead>
                    <TableHead className="text-right">Outstanding</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {customers.map((customer) => (
                    <TableRow
                      key={customer._id}
                      className={cn(!customer.active && "opacity-60")}
                    >
                      <TableCell>
                        <Link
                          href={`/customers/${customer._id}`}
                          className="font-medium hover:underline"
                        >
                          {customer.name}
                        </Link>
                        {!customer.active ? (
                          <Badge variant="secondary" className="ml-2">
                            archived
                          </Badge>
                        ) : null}
                        <p className="text-muted-foreground text-xs">
                          {customer.phone || "No phone"}
                          {customer.lastPurchase
                            ? ` · last ${formatDate(customer.lastPurchase)}`
                            : ""}
                        </p>
                      </TableCell>
                      <TableCell>{payLabel(customer)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {customer.bills}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {money(customer.totalBilled)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {customer.creditBilled
                          ? money(customer.creditBilled)
                          : "—"}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                        {customer.received ? money(customer.received) : "—"}
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right font-semibold tabular-nums",
                          customer.balance > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-muted-foreground",
                        )}
                      >
                        {money(customer.balance)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          {customer.balance > 0 ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setReceiving(customer)}
                            >
                              <HandCoins className="size-4" /> Receive
                            </Button>
                          ) : null}
                          {rowActions(customer)}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y md:hidden">
              {customers.map((customer) => (
                <li key={customer._id} className="p-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/customers/${customer._id}`}
                        className="font-medium hover:underline"
                      >
                        {customer.name}
                      </Link>
                      <p className="text-muted-foreground text-xs">
                        {customer.phone || "No phone"} · {customer.bills}{" "}
                        bill(s)
                      </p>
                      <div className="mt-1">{payLabel(customer)}</div>
                      <p
                        className={cn(
                          "mt-1 text-sm font-semibold tabular-nums",
                          customer.balance > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-muted-foreground",
                        )}
                      >
                        {customer.balance > 0
                          ? `${money(customer.balance)} outstanding`
                          : `${money(customer.totalBilled)} billed`}
                      </p>
                    </div>
                    {rowActions(customer)}
                  </div>
                  {customer.balance > 0 ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="mt-2 w-full"
                      onClick={() => setReceiving(customer)}
                    >
                      <HandCoins className="size-4" /> Receive payment
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <CustomerDialog
        key={`${editing?._id ?? "new"}-${formOpen}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        customer={editing}
        onSaved={refresh}
      />
      <ReceivePaymentDialog
        key={receiving?._id ?? "receive"}
        customer={receiving}
        onOpenChange={(open) => !open && setReceiving(null)}
        onSaved={refresh}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting ? `Delete ${deleting.name}?` : ""}
        description="Customers with bills are archived instead, so their invoices stay intact. Anyone still owing money cannot be removed."
        onConfirm={async () => {
          if (!deleting) return;
          const result = await api<{ archived?: boolean }>(
            `/api/customers/${deleting._id}`,
            {
              method: "DELETE",
            },
          );
          refresh();
          if (result.archived)
            toast.info(
              `${deleting.name} has bills, so it was archived instead`,
            );
        }}
        successMessage="Customer removed"
      />
    </PageShell>
  );
}
