"use client";

import { useMemo, useState } from "react";
import {
  ArchiveRestore,
  MoreVertical,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { toast } from "sonner";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import { money, qty as formatQty, round2 } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Product } from "@/types";
import { ProductDialog } from "./product-dialog";
import { StockDialog } from "./stock-dialog";

export function InventoryScreen({ isAdmin }: { isAdmin: boolean }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [onlyLow, setOnlyLow] = useState(false);
  const [status, setStatus] = useState<ArchiveStatus>("active");
  const debouncedSearch = useDebounced(search, 250);

  const { data, loading, error, reload } = useFetch<{
    products: Product[];
    categories: string[];
  }>(
    `/api/products${qs({
      search: debouncedSearch,
      category,
      lowStock: onlyLow ? 1 : undefined,
      status,
      limit: 500,
    })}`,
  );

  const [editing, setEditing] = useState<Product | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [adjusting, setAdjusting] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState<Product | null>(null);

  const products = useMemo(() => data?.products ?? [], [data]);

  const summary = useMemo(() => {
    const active = products.filter((p) => p.active);
    const archived = products.filter((p) => !p.active).length;
    return {
      count: active.length,
      lowStock: active.filter((p) => p.stock <= p.lowStockAt).length,
      stockCost: round2(
        active.reduce((sum, p) => sum + p.stock * p.costPrice, 0),
      ),
      stockRetail: round2(
        active.reduce((sum, p) => sum + p.stock * p.salePrice, 0),
      ),
      archived,
    };
  }, [products]);

  async function restore(product: Product) {
    await api(`/api/products/${product._id}`, {
      method: "PATCH",
      json: { active: true },
    });
    toast.success(`${product.name} is back in use`);
    void reload({ quiet: true });
  }

  async function remove(product: Product) {
    const result = await api<{ archived?: boolean }>(
      `/api/products/${product._id}`,
      { method: "DELETE" },
    );
    void reload({ quiet: true });
    if (result.archived) {
      toast.info(
        `${product.name} has sales history, so it was archived instead of deleted`,
      );
    }
  }

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setFormOpen(true);
  }

  const rowActions = (product: Product) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Actions for ${product.name}`}
        >
          <MoreVertical className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => openEdit(product)}>
          <Pencil className="size-4" /> Edit
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => setAdjusting(product)}>
          <TrendingUp className="size-4" /> Adjust stock
        </DropdownMenuItem>
        {!product.active ? (
          <DropdownMenuItem onSelect={() => void restore(product)}>
            <ArchiveRestore className="size-4" /> Restore
          </DropdownMenuItem>
        ) : isAdmin ? (
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setDeleting(product)}
          >
            <Trash2 className="size-4" /> Delete
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <PageShell>
      <PageHeader
        title="Inventory"
        description="Products, prices and stock on hand."
        actions={
          <Button onClick={openNew}>
            <Plus className="size-4" /> Add product
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Products"
          value={String(summary.count)}
          icon={Package}
        />
        <StatCard
          label="Low stock"
          value={String(summary.lowStock)}
          tone={summary.lowStock > 0 ? "warning" : "default"}
          hint="At or below alert level"
        />
        <StatCard label="Stock value (cost)" value={money(summary.stockCost)} />
        <StatCard
          label="Stock value (retail)"
          value={money(summary.stockRetail)}
          hint={
            status === "active" && summary.archived
              ? undefined
              : `${summary.archived} archived`
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-[200px] flex-1">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            placeholder="Search by name, code or category"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={category} onValueChange={setCategory}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {(data?.categories ?? []).map((cat) => (
              <SelectItem key={cat} value={cat}>
                {cat}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant={onlyLow ? "default" : "outline"}
          onClick={() => setOnlyLow((v) => !v)}
        >
          Low stock only
        </Button>
        <StatusFilter value={status} onChange={setStatus} />
      </div>

      {status !== "active" ? <ArchivedNotice what="products" /> : null}

      <Card className="overflow-hidden py-0">
        {loading && !data ? (
          <TableSkeleton rows={6} cols={5} />
        ) : error ? (
          <ErrorState message={error} />
        ) : products.length === 0 ? (
          <EmptyState
            title={
              status === "archived" ? "Nothing archived" : "No products yet"
            }
            hint={
              status === "archived"
                ? "Products that appear on bills are archived here instead of being deleted."
                : "Add your first product to start billing."
            }
          />
        ) : (
          <>
            {/* Table on desktop */}
            <div className="hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Sale</TableHead>
                    <TableHead className="text-right">Margin</TableHead>
                    <TableHead className="text-right">Stock</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {products.map((product) => {
                    const margin = round2(
                      product.salePrice - product.costPrice,
                    );
                    const marginPct = product.salePrice
                      ? Math.round((margin / product.salePrice) * 100)
                      : 0;
                    const low = product.stock <= product.lowStockAt;
                    return (
                      <TableRow
                        key={product._id}
                        className={cn(!product.active && "opacity-60")}
                      >
                        <TableCell>
                          <div className="font-medium">{product.name}</div>
                          <div className="text-muted-foreground text-xs">
                            {product.sku || "No code"}
                            {!product.active ? " · archived" : ""}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{product.category}</Badge>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(product.costPrice)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(product.salePrice)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {money(margin)}
                          <span className="text-muted-foreground ml-1 text-xs">
                            {marginPct}%
                          </span>
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-medium tabular-nums",
                            product.stock <= 0
                              ? "text-red-600"
                              : low
                                ? "text-amber-600"
                                : "text-foreground",
                          )}
                        >
                          {formatQty(product.stock, product.unit)}
                        </TableCell>
                        <TableCell className="text-right">
                          {rowActions(product)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Cards on phones */}
            <ul className="divide-y md:hidden">
              {products.map((product) => {
                const low = product.stock <= product.lowStockAt;
                return (
                  <li key={product._id} className="flex items-start gap-2 p-3">
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "truncate font-medium",
                          !product.active && "opacity-60",
                        )}
                      >
                        {product.name}
                      </p>
                      <p className="text-muted-foreground text-xs">
                        {product.category} · {product.sku || "no code"}
                      </p>
                      <p className="mt-1 text-sm tabular-nums">
                        {money(product.salePrice)}
                        <span className="text-muted-foreground">
                          {" "}
                          · cost {money(product.costPrice)}
                        </span>
                      </p>
                      <p
                        className={cn(
                          "text-xs font-medium tabular-nums",
                          product.stock <= 0
                            ? "text-red-600"
                            : low
                              ? "text-amber-600"
                              : "text-muted-foreground",
                        )}
                      >
                        {formatQty(product.stock, product.unit)} in stock
                      </p>
                    </div>
                    {rowActions(product)}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={deleting ? `Delete ${deleting.name}?` : ""}
        description="Products that already appear on bills are archived instead, so your history stays intact."
        onConfirm={async () => {
          if (deleting) await remove(deleting);
        }}
        successMessage="Product removed"
      />

      <ProductDialog
        key={`${editing?._id ?? "new"}-${formOpen}`}
        open={formOpen}
        onOpenChange={setFormOpen}
        product={editing}
        onSaved={() => void reload({ quiet: true })}
      />
      <StockDialog
        product={adjusting}
        onOpenChange={(open) => !open && setAdjusting(null)}
        onSaved={() => void reload({ quiet: true })}
      />
    </PageShell>
  );
}
