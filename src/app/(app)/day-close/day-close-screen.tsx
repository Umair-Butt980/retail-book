"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, LockOpen, Plus, Printer, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageHeader, PageShell } from "@/components/shared/page-header";
import { ConfirmDialog } from "@/components/shared/confirm-button";
import { ErrorState, TableSkeleton } from "@/components/shared/states";
import { useFetch } from "@/hooks/use-fetch";
import { api, errorMessage } from "@/lib/client";
import { formatDate, formatDateTime, money, round2 } from "@/lib/format";
import { dayKey } from "@/lib/date";
import { ShopLogo, useShop } from "@/components/shop-provider";
import { cn } from "@/lib/utils";
import type { DayClose, Expense, PeriodTotals } from "@/types";
import { ExpenseDialog } from "../expenses/expense-dialog";

type Response = {
  day: string;
  totals: PeriodTotals;
  expenses: Expense[];
  dayClose: DayClose | null;
  recent: DayClose[];
};

export function DayCloseScreen() {
  const shop = useShop();
  const [day, setDay] = useState(() => dayKey());
  const { data, loading, error, reload } = useFetch<Response>(
    `/api/day-close?day=${day}`,
  );

  const [openingCash, setOpeningCash] = useState("0");
  const [countedCash, setCountedCash] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [reopening, setReopening] = useState(false);

  const refresh = () => void reload({ quiet: true });

  if (loading && !data) {
    return (
      <PageShell>
        <PageHeader title="Day close" />
        <TableSkeleton rows={6} cols={3} />
      </PageShell>
    );
  }
  if (error) {
    return (
      <PageShell>
        <PageHeader title="Day close" />
        <ErrorState message={error} />
      </PageShell>
    );
  }
  if (!data) return null;

  const { totals, expenses, dayClose, recent } = data;
  const opening = Number(openingCash) || 0;
  const counted = Number(countedCash) || 0;
  const expectedCash = round2(opening + totals.expectedCash);
  const difference = round2(counted - expectedCash);
  const closed = Boolean(dayClose);

  async function closeDay() {
    setBusy(true);
    try {
      await api("/api/day-close", {
        json: { day, openingCash: opening, countedCash: counted, note },
      });
      toast.success(`Counter closed for ${formatDate(day)}`);
      refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell>
      <PageHeader
        title="Day close"
        description="Tally the counter, record the day's expenses and lock the numbers in."
        actions={
          <>
            <Input
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value || dayKey())}
              className="w-[160px]"
              aria-label="Business day"
            />
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="size-4" /> Print
            </Button>
          </>
        }
      />

      {closed ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-sm dark:border-emerald-900 dark:bg-emerald-950">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-emerald-600" />
            Closed by {dayClose?.closedByName} on{" "}
            {formatDateTime(dayClose?.closedAt)}
          </span>
          <Button variant="ghost" size="sm" onClick={() => setReopening(true)}>
            <LockOpen className="size-4" /> Reopen day
          </Button>
        </div>
      ) : null}

      {/* Print-only heading */}
      <div className="hidden print:mb-4 print:block">
        <div className="flex items-center gap-2">
          <ShopLogo shop={shop} size="sm" />
          <h1 className="text-lg font-bold">{shop.name}</h1>
        </div>
        <p className="text-sm">Day statement — {formatDate(day)}</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Day statement */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Statement for {formatDate(day)}</CardTitle>
            <CardDescription>
              {totals.salesCount} bill{totals.salesCount === 1 ? "" : "s"} rung
              up
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <Row label="Sales billed" value={money(totals.grossSales)} />
            <Row
              label="Discounts given"
              value={`- ${money(totals.discount)}`}
              muted
            />
            <Row label="Net sales" value={money(totals.salesTotal)} strong />
            <Row
              label="Cost of goods sold"
              value={`- ${money(totals.costOfGoods)}`}
              muted
            />
            <Separator />
            <Row
              label="Gross profit"
              value={money(totals.grossProfit)}
              strong
            />
            <Row
              label="Shop expenses"
              value={`- ${money(totals.expenses)}`}
              muted
            />
            <Separator />
            <Row
              label="Net profit for the day"
              value={money(totals.netProfit)}
              strong
              tone={totals.netProfit >= 0 ? "positive" : "negative"}
            />
            <Separator />
            <Row
              label="Cash taken at the counter"
              value={money(totals.cashSales)}
              muted
              hint={
                totals.oldDuesOnBills > 0
                  ? `includes ${money(totals.oldDuesOnBills)} against older credit`
                  : undefined
              }
            />
            <Row
              label="Cash paid for stock"
              value={`- ${money(totals.purchasesPaidCash)}`}
              muted
            />
            <Row
              label="Card / bank taken"
              value={money(totals.cardBankSales)}
              muted
            />
            <Row
              label="Left on credit today"
              value={money(totals.creditSales)}
              muted
            />
            <Row
              label="Stock purchased"
              value={money(totals.purchases)}
              muted
            />
            <Row
              label="Paid to vendors"
              value={money(totals.vendorPayments)}
              muted
            />
            <Row
              label="Received from customers"
              value={money(totals.customerReceipts)}
              muted
            />
          </CardContent>
        </Card>

        {/* Cash count */}
        <Card>
          <CardHeader>
            <CardTitle>Cash in the drawer</CardTitle>
            <CardDescription>
              Compare what should be there with what is.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="opening-cash">Opening float</Label>
              <Input
                id="opening-cash"
                inputMode="decimal"
                value={
                  closed ? String(dayClose?.openingCash ?? 0) : openingCash
                }
                onChange={(e) => setOpeningCash(e.target.value)}
                disabled={closed}
                className="tabular-nums"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="counted-cash">Counted cash</Label>
              <Input
                id="counted-cash"
                inputMode="decimal"
                placeholder="What you actually counted"
                value={
                  closed ? String(dayClose?.countedCash ?? 0) : countedCash
                }
                onChange={(e) => setCountedCash(e.target.value)}
                disabled={closed}
                className="tabular-nums"
              />
            </div>

            <Separator />

            <div className="space-y-1 text-sm">
              <Row
                label="Expected in drawer"
                value={money(
                  closed ? (dayClose?.totals.expectedCash ?? 0) : expectedCash,
                )}
                strong
              />
              <Row
                label="Difference"
                value={money(
                  closed ? (dayClose?.totals.cashDifference ?? 0) : difference,
                )}
                tone={
                  (closed
                    ? (dayClose?.totals.cashDifference ?? 0)
                    : difference) < 0
                    ? "negative"
                    : "positive"
                }
                strong
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="close-note">Note</Label>
              <Textarea
                id="close-note"
                rows={2}
                placeholder="Anything worth remembering about today"
                value={closed ? (dayClose?.note ?? "") : note}
                onChange={(e) => setNote(e.target.value)}
                disabled={closed}
              />
            </div>

            <Button
              className="w-full"
              onClick={closeDay}
              disabled={busy || closed}
            >
              {closed
                ? "Day already closed"
                : busy
                  ? "Closing…"
                  : "Close the counter"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Today's expenses */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Expenses on {formatDate(day)}</CardTitle>
              <CardDescription>
                {money(totals.expenses)} in total
              </CardDescription>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setExpenseOpen(true)}
            >
              <Plus className="size-4" /> Add expense
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {expenses.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No expenses recorded for this day.
            </p>
          ) : (
            <ul className="divide-y">
              {expenses.map((expense) => (
                <li key={expense._id} className="flex items-center gap-2 py-2">
                  <Badge variant="secondary">{expense.category}</Badge>
                  <span className="text-muted-foreground min-w-0 flex-1 truncate text-sm">
                    {expense.note || "—"}
                  </span>
                  <span className="font-medium tabular-nums">
                    {money(expense.amount)}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="print:hidden"
                    aria-label="Delete expense"
                    onClick={async () => {
                      try {
                        await api(`/api/expenses/${expense._id}`, {
                          method: "DELETE",
                        });
                        toast.success("Expense deleted");
                        refresh();
                      } catch (err) {
                        toast.error(errorMessage(err));
                      }
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {/* Recently closed days */}
      {recent.length ? (
        <Card className="overflow-hidden py-0 print:hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Day</TableHead>
                <TableHead className="text-right">Sales</TableHead>
                <TableHead className="text-right">Expenses</TableHead>
                <TableHead className="text-right">Net profit</TableHead>
                <TableHead className="text-right">Cash diff.</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent.map((entry) => (
                <TableRow
                  key={entry._id}
                  className="cursor-pointer"
                  onClick={() => setDay(entry.day)}
                >
                  <TableCell className="font-medium">
                    {formatDate(entry.day)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {money(entry.totals.salesTotal)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {money(entry.totals.expenses)}
                  </TableCell>
                  <TableCell
                    className={cn(
                      "text-right tabular-nums",
                      entry.totals.netProfit >= 0
                        ? "text-emerald-600"
                        : "text-red-600",
                    )}
                  >
                    {money(entry.totals.netProfit)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {money(entry.totals.cashDifference)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : null}

      <ExpenseDialog
        key={`${day}-${expenseOpen}`}
        open={expenseOpen}
        onOpenChange={setExpenseOpen}
        expense={null}
        defaultDay={day}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={reopening}
        onOpenChange={setReopening}
        title={`Reopen ${formatDate(day)}?`}
        description="The saved snapshot is removed so you can record late entries and close again."
        confirmLabel="Reopen"
        onConfirm={async () => {
          await api(`/api/day-close?day=${day}`, { method: "DELETE" });
          refresh();
        }}
        successMessage="Day reopened"
      />
    </PageShell>
  );
}

function Row({
  label,
  value,
  muted,
  strong,
  tone,
  hint,
}: {
  label: string;
  value: string;
  muted?: boolean;
  strong?: boolean;
  tone?: "positive" | "negative";
  /** A note under the label, for a figure that needs explaining. */
  hint?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span
        className={cn(
          muted && "text-muted-foreground",
          strong && "font-semibold",
        )}
      >
        {label}
        {hint ? (
          <span className="text-muted-foreground block text-xs">{hint}</span>
        ) : null}
      </span>
      <span
        className={cn(
          "tabular-nums",
          strong && "font-semibold",
          tone === "positive" && "text-emerald-600 dark:text-emerald-400",
          tone === "negative" && "text-red-600 dark:text-red-400",
        )}
      >
        {value}
      </span>
    </div>
  );
}
