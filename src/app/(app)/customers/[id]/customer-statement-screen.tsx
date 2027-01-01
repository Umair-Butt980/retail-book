"use client";

import { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, ChevronRight, HandCoins, Printer, Trash2 } from "lucide-react";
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
import { api, errorMessage, qs } from "@/lib/client";
import { formatDate, formatDateTime, money } from "@/lib/format";
import { ShopLogo, useShop } from "@/components/shop-provider";
import { cn } from "@/lib/utils";
import type { CustomerBill, CustomerPayment, CustomerWithTotals } from "@/types";
import { ReceivePaymentDialog } from "../receive-payment-dialog";

type Response = {
  customer: CustomerWithTotals;
  bills: CustomerBill[];
  payments: CustomerPayment[];
};

/** How much of a bill was settled at the counter. */
function billSettlement(bill: CustomerBill) {
  if (bill.paidAmount <= 0) return "Credit";
  if (bill.paidAmount >= bill.total) return bill.paymentMethod;
  return `Part paid (${money(bill.paidAmount)})`;
}

export function CustomerStatementScreen({ customerId }: { customerId: string }) {
  const shop = useShop();
  const [range, setRange] = useState<DateRange>(ALL_TIME);
  const filtered = Boolean(range.from || range.to);
  const { data, loading, error, reload } = useFetch<Response>(
    `/api/customers/${customerId}${qs({ from: range.from, to: range.to })}`,
  );
  const [receiving, setReceiving] = useState(false);

  if (loading && !data) {
    return (
      <PageShell>
        <PageHeader title="Customer" />
        <TableSkeleton rows={6} cols={4} />
      </PageShell>
    );
  }
  if (error) {
    return (
      <PageShell>
        <PageHeader title="Customer" />
        <ErrorState message={error} />
      </PageShell>
    );
  }
  if (!data) return null;

  const { customer, bills, payments } = data;
  const refresh = () => void reload({ quiet: true });

  async function deletePayment(payment: CustomerPayment) {
    try {
      await api(`/api/customer-payments/${payment._id}`, { method: "DELETE" });
      toast.success("Payment removed — the amount is back on their balance");
      refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <PageShell>
      <div className="print:hidden">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/customers">
            <ArrowLeft className="size-4" /> All customers
          </Link>
        </Button>
      </div>

      <PageHeader
        title={customer.name}
        description={[customer.phone, customer.address].filter(Boolean).join(" · ") || "Customer statement"}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="size-4" /> Print
            </Button>
            {customer.balance > 0 ? (
              <Button size="sm" onClick={() => setReceiving(true)}>
                <HandCoins className="size-4" /> Receive payment
              </Button>
            ) : null}
          </>
        }
      />

      <div className="print:hidden">
        <DateRangeFilter value={range} onChange={setRange} />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label={filtered ? "Billed in period" : "Total billed"}
          value={money(customer.totalBilled)}
          hint={`${customer.bills} bill(s)`}
        />
        <StatCard label="Taken on credit" value={money(customer.creditBilled)} />
        <StatCard label="Payments received" value={money(customer.received)} tone="positive" />
        <StatCard
          label="Still owes"
          value={money(customer.balance)}
          tone={customer.balance > 0 ? "warning" : "positive"}
          icon={HandCoins}
        />
      </div>

      {/* Print-only heading */}
      <div className="hidden print:mb-4 print:block">
        <div className="flex items-center gap-2">
          <ShopLogo shop={shop} size="sm" />
          <h1 className="text-lg font-bold">{shop.name}</h1>
        </div>
        <p className="text-sm">
          Customer statement — {customer.name}
          {filtered ? ` (${dateRangeLabel(range)})` : ""}
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Invoices */}
        <Card className="overflow-hidden pb-0">
          <CardHeader>
            <CardTitle>Invoices</CardTitle>
            <CardDescription>Tap any bill to open it.</CardDescription>
          </CardHeader>
          {bills.length === 0 ? (
            <EmptyState title="No bills in this period" />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Paid by</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="w-8" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {bills.map((bill) => (
                  <TableRow key={bill._id} className="cursor-pointer">
                    <TableCell className="font-medium">
                      <Link href={`/sales/${bill._id}`} className="hover:underline">
                        {bill.billNo}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                      {formatDate(bill.date)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={bill.paidAmount >= bill.total ? "secondary" : "default"}
                        className="capitalize"
                      >
                        {billSettlement(bill)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-medium tabular-nums">
                      {money(bill.total)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/sales/${bill._id}`} aria-label={`Open ${bill.billNo}`}>
                        <ChevronRight className="text-muted-foreground size-4" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        {/* Payments received */}
        <Card className="overflow-hidden pb-0">
          <CardHeader>
            <CardTitle>Payments received</CardTitle>
            <CardDescription>Money taken against their credit.</CardDescription>
          </CardHeader>
          {payments.length === 0 ? (
            <EmptyState
              title="No payments recorded"
              hint={
                customer.balance > 0
                  ? `${customer.name} owes ${money(customer.balance)}.`
                  : "Nothing outstanding."
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Note</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="w-8 print:hidden" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {payments.map((payment) => (
                  <TableRow key={payment._id}>
                    <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                      {formatDateTime(payment.date)}
                    </TableCell>
                    <TableCell className="capitalize">{payment.method}</TableCell>
                    <TableCell className="text-muted-foreground text-sm">
                      {payment.note || payment.reference || "—"}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-medium tabular-nums",
                        "text-emerald-600 dark:text-emerald-400",
                      )}
                    >
                      {money(payment.amount)}
                    </TableCell>
                    <TableCell className="text-right print:hidden">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Remove payment"
                        onClick={() => deletePayment(payment)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      {customer.balance > 0 ? (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium">Outstanding balance</p>
              <p className="text-muted-foreground text-xs">
                {customer.name} has {money(customer.balance)} still to pay.
              </p>
            </div>
            <Button onClick={() => setReceiving(true)} className="print:hidden">
              <HandCoins className="size-4" /> Receive payment
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <ReceivePaymentDialog
        key={receiving ? "open" : "closed"}
        customer={receiving ? customer : null}
        onOpenChange={(open) => !open && setReceiving(false)}
        onSaved={refresh}
      />
    </PageShell>
  );
}
