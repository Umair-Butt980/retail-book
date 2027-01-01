"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, Line as RechartsLine, LineChart, XAxis, YAxis } from "recharts";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { PageHeader, PageShell } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ErrorState, TableSkeleton } from "@/components/shared/states";
import { useFetch } from "@/hooks/use-fetch";
import { qs } from "@/lib/client";
import { formatDate, money, moneyShort, round2 } from "@/lib/format";
import { addDays, dayKey, dayLabel, parseDayKey } from "@/lib/date";
import { downloadStatementPdf } from "@/lib/pdf";
import { ShopLogo, useShop } from "@/components/shop-provider";
import { cn } from "@/lib/utils";
import type { Statement } from "@/types";

const salesConfig = {
  sales: { label: "Sales", color: "var(--chart-1)" },
  profit: { label: "Gross profit", color: "var(--chart-2)" },
  netProfit: { label: "Net profit", color: "var(--chart-3)" },
} satisfies ChartConfig;

const expenseConfig = {
  expenses: { label: "Expenses", color: "var(--chart-4)" },
} satisfies ChartConfig;

export function ReportsScreen() {
  const shop = useShop();
  const [today] = useState(() => dayKey());
  const [from, setFrom] = useState(() => dayKey(addDays(parseDayKey(dayKey()), -29)));
  const [to, setTo] = useState(today);

  const { data, loading, error } = useFetch<Statement>(`/api/reports/statement${qs({ from, to })}`);

  function setRange(days: number) {
    setTo(today);
    setFrom(dayKey(addDays(parseDayKey(today), -(days - 1))));
  }

  return (
    <PageShell>
      <PageHeader
        title="Reports"
        description="Profit and loss for any period, ready to print or save."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="size-4" /> Print
            </Button>
            <Button size="sm" disabled={!data} onClick={() => data && downloadStatementPdf(data, shop)}>
              <Download className="size-4" /> PDF
            </Button>
          </>
        }
      />

      <Card className="print:hidden">
        <CardContent className="flex flex-wrap items-end gap-3">
          <div className="space-y-2">
            <Label htmlFor="from">From</Label>
            <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="to">To</Label>
            <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div className="flex gap-1">
            <Button variant="outline" size="sm" onClick={() => setRange(7)}>
              7 days
            </Button>
            <Button variant="outline" size="sm" onClick={() => setRange(30)}>
              30 days
            </Button>
            <Button variant="outline" size="sm" onClick={() => setRange(90)}>
              90 days
            </Button>
          </div>
        </CardContent>
      </Card>

      {loading && !data ? (
        <TableSkeleton rows={8} cols={4} />
      ) : error ? (
        <ErrorState message={error} />
      ) : !data ? null : (
        <StatementBody statement={data} />
      )}
    </PageShell>
  );
}

function StatementBody({ statement }: { statement: Statement }) {
  const shop = useShop();
  const t = statement.totals;
  const chartData = statement.series.map((point) => ({ ...point, label: dayLabel(point.day) }));
  const margin = t.salesTotal ? Math.round((t.netProfit / t.salesTotal) * 100) : 0;

  return (
    <>
      <div className="hidden print:mb-4 print:block">
        <div className="flex items-center gap-2">
          <ShopLogo shop={shop} size="sm" />
          <h1 className="text-lg font-bold">{shop.name}</h1>
        </div>
        <p className="text-sm">
          Statement {formatDate(statement.from)} — {formatDate(statement.to)}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Sales" value={money(t.salesTotal)} hint={`${t.salesCount} bills`} />
        <StatCard label="Gross profit" value={money(t.grossProfit)} tone="positive" />
        <StatCard label="Expenses" value={money(t.expenses)} tone="warning" />
        <StatCard
          label="Net profit"
          value={money(t.netProfit)}
          hint={`${margin}% of sales`}
          tone={t.netProfit >= 0 ? "positive" : "negative"}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profit &amp; loss</CardTitle>
          <CardDescription>
            {formatDate(statement.from)} — {formatDate(statement.to)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <Line label="Sales billed" value={money(t.grossSales)} />
          <Line label="Discounts given" value={`- ${money(t.discount)}`} muted />
          <Line label="Net sales" value={money(t.salesTotal)} strong />
          <Line label="Cost of goods sold" value={`- ${money(statement.costOfGoods)}`} muted />
          <Separator />
          <Line label="Gross profit" value={money(t.grossProfit)} strong />
          <Line label="Shop expenses" value={`- ${money(t.expenses)}`} muted />
          <Separator />
          <Line
            label="Net profit"
            value={money(t.netProfit)}
            strong
            tone={t.netProfit >= 0 ? "positive" : "negative"}
          />
          <Separator />
          <Line label="Stock purchased" value={money(t.purchases)} muted />
          <Line label="Paid to vendors" value={money(t.vendorPayments)} muted />
          <Line
            label="Received from customers"
            value={money(t.customerReceipts)}
            muted
          />
          <Line label="Average bill" value={money(t.salesCount ? round2(t.salesTotal / t.salesCount) : 0)} muted />
        </CardContent>
      </Card>

      <Card className="print:break-inside-avoid">
        <CardHeader>
          <CardTitle>Daily trend</CardTitle>
        </CardHeader>
        <CardContent>
          <ChartContainer config={salesConfig} className="h-[260px] w-full">
            <LineChart data={chartData} margin={{ left: 4, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={60}
                tickFormatter={(value: number) => moneyShort(value)}
              />
              <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
              <RechartsLine dataKey="sales" stroke="var(--color-sales)" strokeWidth={2} dot={false} />
              <RechartsLine dataKey="profit" stroke="var(--color-profit)" strokeWidth={2} dot={false} />
              <RechartsLine
                dataKey="netProfit"
                stroke="var(--color-netProfit)"
                strokeWidth={2}
                dot={false}
                strokeDasharray="4 4"
              />
            </LineChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Expenses per day</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={expenseConfig} className="h-[220px] w-full">
              <BarChart data={chartData} margin={{ left: 4, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={60}
                  tickFormatter={(value: number) => moneyShort(value)}
                />
                <ChartTooltip content={<ChartTooltipContent indicator="line" />} />
                <Bar dataKey="expenses" fill="var(--color-expenses)" radius={4} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Where the money went</CardTitle>
            <CardDescription>Expenses by category</CardDescription>
          </CardHeader>
          <CardContent>
            {statement.expensesByCategory.length === 0 ? (
              <p className="text-muted-foreground text-sm">No expenses in this period.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {statement.expensesByCategory.map((row) => (
                  <li key={row.category} className="flex justify-between">
                    <span>{row.category}</span>
                    <span className="tabular-nums">{money(row.total)}</span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Best sellers</TableHead>
              <TableHead className="text-right">Qty</TableHead>
              <TableHead className="text-right">Revenue</TableHead>
              <TableHead className="text-right">Profit</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {statement.topProducts.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground text-center">
                  No sales in this period.
                </TableCell>
              </TableRow>
            ) : (
              statement.topProducts.map((product) => (
                <TableRow key={product.id}>
                  <TableCell className="font-medium">{product.name}</TableCell>
                  <TableCell className="text-right tabular-nums">{product.qty}</TableCell>
                  <TableCell className="text-right tabular-nums">{money(product.revenue)}</TableCell>
                  <TableCell className="text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                    {money(product.profit)}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}

function Line({
  label,
  value,
  muted,
  strong,
  tone,
}: {
  label: string;
  value: string;
  muted?: boolean;
  strong?: boolean;
  tone?: "positive" | "negative";
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className={cn(muted && "text-muted-foreground", strong && "font-semibold")}>{label}</span>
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
