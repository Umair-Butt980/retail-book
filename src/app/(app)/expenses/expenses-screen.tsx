"use client";

import { useState } from "react";
import { MoreVertical, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { useFetch } from "@/hooks/use-fetch";
import { api, qs } from "@/lib/client";
import { formatDate, money, round2 } from "@/lib/format";
import { addDays, dayKey, parseDayKey } from "@/lib/date";
import type { Expense } from "@/types";
import { ExpenseDialog } from "./expense-dialog";

const PRESETS = [
  { key: "today", label: "Today", days: 0 },
  { key: "week", label: "7 days", days: 6 },
  { key: "month", label: "30 days", days: 29 },
  { key: "all", label: "All", days: null },
] as const;

type Response = {
  expenses: Expense[];
  total: number;
  byCategory: { category: string; amount: number }[];
};

export function ExpensesScreen() {
  const [preset, setPreset] = useState<(typeof PRESETS)[number]["key"]>("month");
  const [today] = useState(() => dayKey());

  const days = PRESETS.find((p) => p.key === preset)?.days ?? null;
  const from = days === null ? undefined : dayKey(addDays(parseDayKey(today), -days));

  const { data, loading, error, reload } = useFetch<Response>(
    `/api/expenses${qs({ from, limit: 300 })}`,
  );

  const [editing, setEditing] = useState<Expense | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Expense | null>(null);

  const expenses = data?.expenses ?? [];
  const refresh = () => void reload({ quiet: true });
  const perDay = days === null || days === 0 ? null : round2((data?.total ?? 0) / (days + 1));

  const rowActions = (expense: Expense) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Expense actions">
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onSelect={() => {
            setEditing(expense);
            setFormOpen(true);
          }}
        >
          <Pencil className="size-4" /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onSelect={() => setDeleting(expense)}>
          <Trash2 className="size-4" /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <PageShell>
      <PageHeader
        title="Expenses"
        description="Everything the shop spends outside of stock purchases."
        actions={
          <Button
            onClick={() => {
              setEditing(null);
              setFormOpen(true);
            }}
          >
            <Plus className="size-4" /> Add expense
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Entries" value={String(expenses.length)} icon={Wallet} />
        <StatCard label="Total spent" value={money(data?.total ?? 0)} tone="warning" />
        <StatCard label="Average per day" value={perDay === null ? "—" : money(perDay)} />
        <StatCard
          label="Biggest category"
          value={data?.byCategory[0]?.category ?? "—"}
          hint={data?.byCategory[0] ? money(data.byCategory[0].amount) : undefined}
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

      {data?.byCategory.length ? (
        <Card>
          <CardHeader>
            <CardTitle>By category</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {data.byCategory.map((row) => {
                const share = data.total ? Math.round((row.amount / data.total) * 100) : 0;
                return (
                  <li key={row.category} className="space-y-1">
                    <div className="flex justify-between text-sm">
                      <span>{row.category}</span>
                      <span className="tabular-nums">
                        {money(row.amount)} <span className="text-muted-foreground">({share}%)</span>
                      </span>
                    </div>
                    <div className="bg-muted h-1.5 overflow-hidden rounded-full">
                      <div className="bg-primary h-full rounded-full" style={{ width: `${share}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <Card className="overflow-hidden py-0">
        {loading && !data ? (
          <TableSkeleton rows={5} cols={4} />
        ) : error ? (
          <ErrorState message={error} />
        ) : expenses.length === 0 ? (
          <EmptyState
            title="No expenses in this period"
            hint="Record shop expenses as they happen, or at day close."
          />
        ) : (
          <>
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Note</TableHead>
                    <TableHead>Added by</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.map((expense) => (
                    <TableRow key={expense._id}>
                      <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                        {formatDate(expense.date)}
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{expense.category}</Badge>
                      </TableCell>
                      <TableCell className="text-sm">{expense.note || "—"}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {expense.createdByName || "—"}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">
                        {money(expense.amount)}
                      </TableCell>
                      <TableCell className="text-right">{rowActions(expense)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <ul className="divide-y md:hidden">
              {expenses.map((expense) => (
                <li key={expense._id} className="flex items-start gap-2 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{expense.category}</p>
                    <p className="text-muted-foreground text-xs">
                      {formatDate(expense.date)}
                      {expense.note ? ` · ${expense.note}` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums">{money(expense.amount)}</span>
                  {rowActions(expense)}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <ExpenseDialog
        key={`${editing?._id ?? "new"}-${formOpen}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        expense={editing}
        onSaved={refresh}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="Delete this expense?"
        description="It will no longer count against the day's profit."
        onConfirm={async () => {
          if (!deleting) return;
          await api(`/api/expenses/${deleting._id}`, { method: "DELETE" });
          refresh();
        }}
        successMessage="Expense deleted"
      />
    </PageShell>
  );
}
