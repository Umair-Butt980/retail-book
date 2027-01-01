"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  Banknote,
  Boxes,
  Receipt,
  ShoppingCart,
  TrendingUp,
  Truck,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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
import { money, moneyShort, qty as formatQty } from "@/lib/format";
import { dayLabel } from "@/lib/date";
import type { DashboardData } from "@/types";

const RANGES = [7, 14, 30] as const;

const salesConfig = {
  sales: { label: "Sales", color: "var(--chart-1)" },
  profit: { label: "Profit", color: "var(--chart-2)" },
} satisfies ChartConfig;

const expenseConfig = {
  expenses: { label: "Expenses", color: "var(--chart-4)" },
} satisfies ChartConfig;

const PIE_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
];

export function DashboardScreen({ userName }: { userName: string }) {
  const [days, setDays] = useState<(typeof RANGES)[number]>(14);
  const { data, loading, error } = useFetch<DashboardData>(
    `/api/dashboard?days=${days}`,
  );

  if (loading && !data) {
    return (
      <PageShell>
        <PageHeader title="Dashboard" />
        <TableSkeleton rows={8} cols={4} />
      </PageShell>
    );
  }
  if (error) {
    return (
      <PageShell>
        <PageHeader title="Dashboard" />
        <ErrorState message={error} />
      </PageShell>
    );
  }
  if (!data) return null;

  const {
    today,
    month,
    series,
    topProducts,
    expensesByCategory,
    vendors,
    inventory,
  } = data;
  const chartData = series.map((point) => ({
    ...point,
    label: dayLabel(point.day),
  }));

  return (
    <PageShell>
      <PageHeader
        title={userName ? `Hello, ${userName.split(" ")[0]}` : "Dashboard"}
        description="Today at a glance, and how the shop is trending."
        actions={
          <div className="flex items-center gap-2">
            {data.dayClosed ? (
              <Badge variant="secondary">Day closed</Badge>
            ) : null}
            <Button asChild>
              <Link href="/pos">
                <ShoppingCart className="size-4" /> New bill
              </Link>
            </Button>
          </div>
        }
      />

      {/* Today */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Today's sales"
          value={money(today.salesTotal)}
          hint={`${today.salesCount} bill${today.salesCount === 1 ? "" : "s"}`}
          icon={Receipt}
        />
        <StatCard
          label="Today's profit"
          value={money(today.netProfit)}
          hint={`Gross ${money(today.grossProfit)}`}
          tone={today.netProfit >= 0 ? "positive" : "negative"}
          icon={TrendingUp}
        />
        <StatCard
          label="Today's expenses"
          value={money(today.expenses)}
          icon={Wallet}
          tone={today.expenses > 0 ? "warning" : "default"}
        />
        <StatCard
          label="Cash movement today"
          value={money(today.expectedCash)}
          hint={
            today.expectedCash < 0
              ? "More cash paid out than taken in"
              : "Cash taken in, less cash paid out"
          }
          tone={today.expectedCash < 0 ? "negative" : "default"}
          icon={Banknote}
        />
      </div>

      {/* Sales & profit trend */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Sales &amp; profit</CardTitle>
              <CardDescription>Last {days} days</CardDescription>
            </div>
            <div className="flex gap-1">
              {RANGES.map((r) => (
                <Button
                  key={r}
                  size="sm"
                  variant={days === r ? "default" : "outline"}
                  onClick={() => setDays(r)}
                >
                  {r}d
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <ChartContainer config={salesConfig} className="h-[260px] w-full">
            <AreaChart data={chartData} margin={{ left: 4, right: 8, top: 8 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                minTickGap={16}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={60}
                tickFormatter={(value: number) => moneyShort(value)}
              />
              <ChartTooltip
                content={<ChartTooltipContent indicator="line" />}
              />
              <Area
                dataKey="sales"
                type="monotone"
                fill="var(--color-sales)"
                fillOpacity={0.2}
                stroke="var(--color-sales)"
                strokeWidth={2}
              />
              <Area
                dataKey="profit"
                type="monotone"
                fill="var(--color-profit)"
                fillOpacity={0.2}
                stroke="var(--color-profit)"
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Daily expenses */}
        <Card>
          <CardHeader>
            <CardTitle>Daily expenses</CardTitle>
            <CardDescription>What the shop spent each day</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={expenseConfig} className="h-[220px] w-full">
              <BarChart data={chartData} margin={{ left: 4, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis
                  dataKey="label"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={8}
                  minTickGap={16}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  width={60}
                  tickFormatter={(value: number) => moneyShort(value)}
                />
                <ChartTooltip
                  content={<ChartTooltipContent indicator="line" />}
                />
                <Bar
                  dataKey="expenses"
                  fill="var(--color-expenses)"
                  radius={4}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Expense split this month */}
        <Card>
          <CardHeader>
            <CardTitle>Expenses this month</CardTitle>
            <CardDescription>
              {money(month.expenses)} across categories
            </CardDescription>
          </CardHeader>
          <CardContent>
            {expensesByCategory.length === 0 ? (
              <p className="text-muted-foreground py-10 text-center text-sm">
                No expenses recorded this month.
              </p>
            ) : (
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <ChartContainer
                  config={{}}
                  className="h-[180px] w-[180px] shrink-0"
                >
                  <PieChart>
                    <ChartTooltip
                      content={
                        <ChartTooltipContent nameKey="category" hideLabel />
                      }
                    />
                    <Pie
                      data={expensesByCategory}
                      dataKey="total"
                      nameKey="category"
                      innerRadius={40}
                    >
                      {expensesByCategory.map((entry, index) => (
                        <Cell
                          key={entry.category}
                          fill={PIE_COLORS[index % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ChartContainer>
                <ul className="w-full space-y-1 text-sm">
                  {expensesByCategory.slice(0, 6).map((entry, index) => (
                    <li
                      key={entry.category}
                      className="flex items-center gap-2"
                    >
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{
                          background: PIE_COLORS[index % PIE_COLORS.length],
                        }}
                      />
                      <span className="truncate">{entry.category}</span>
                      <span className="ml-auto tabular-nums">
                        {money(entry.total)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Month summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Sales this month"
          value={money(month.salesTotal)}
          hint={`${month.salesCount} bills`}
        />
        <StatCard
          label="Net profit this month"
          value={money(month.netProfit)}
          tone={month.netProfit >= 0 ? "positive" : "negative"}
        />
        <StatCard
          label="Owed to vendors"
          value={money(vendors.totalPayable)}
          icon={Truck}
          tone="warning"
        />
        <StatCard
          label="Stock value"
          value={money(inventory.stockValueCost)}
          hint={`Retail ${money(inventory.stockValueRetail)}`}
          icon={Boxes}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Best sellers */}
        <Card>
          <CardHeader>
            <CardTitle>Best sellers</CardTitle>
            <CardDescription>Last {days} days</CardDescription>
          </CardHeader>
          <CardContent>
            {topProducts.length === 0 ? (
              <p className="text-muted-foreground text-sm">No sales yet.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {topProducts.map((product) => (
                  <li key={product.id} className="flex items-start gap-2">
                    <span className="min-w-0 flex-1 truncate">
                      {product.name}
                    </span>
                    <span className="text-muted-foreground shrink-0 text-xs tabular-nums">
                      {formatQty(product.qty)}
                    </span>
                    <span className="shrink-0 tabular-nums">
                      {money(product.revenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Vendor balances */}
        <Card>
          <CardHeader>
            <CardTitle>Vendor balances</CardTitle>
            <CardDescription>Outstanding credit</CardDescription>
          </CardHeader>
          <CardContent>
            {vendors.top.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                Nothing owed right now.
              </p>
            ) : (
              <ul className="space-y-2 text-sm">
                {vendors.top.map((vendor) => (
                  <li key={vendor.id} className="flex items-center gap-2">
                    <Link
                      href={`/vendors/${vendor.id}`}
                      className="min-w-0 flex-1 truncate hover:underline"
                    >
                      {vendor.name}
                    </Link>
                    <span className="shrink-0 font-medium tabular-nums">
                      {money(vendor.balance)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Low stock */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-600" /> Running low
            </CardTitle>
            <CardDescription>At or below the alert level</CardDescription>
          </CardHeader>
          <CardContent>
            {inventory.lowStock.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                Everything is well stocked.
              </p>
            ) : (
              <ul className="space-y-2 text-sm">
                {inventory.lowStock.map((product) => (
                  <li key={product._id} className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 truncate">
                      {product.name}
                    </span>
                    <Badge
                      variant={product.stock <= 0 ? "destructive" : "secondary"}
                    >
                      {formatQty(product.stock, product.unit)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}
