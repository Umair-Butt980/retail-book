"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, Minus, Plus, Printer, Search, ShoppingCart, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/shared/states";
import { useDebounced, useFetch } from "@/hooks/use-fetch";
import { api, errorMessage, qs } from "@/lib/client";
import { money, round2 } from "@/lib/format";
import { downloadSalePdf } from "@/lib/pdf";
import { cn } from "@/lib/utils";
import type { Product, Sale } from "@/types";

type CartLine = {
  productId: string;
  name: string;
  unit: string;
  price: number;
  /** Most that can go on this line — shelf stock, plus what this bill already took. */
  stock: number;
  qty: number;
};

export type EditableBill = {
  id: string;
  billNo: string;
  discount: number;
  paymentMethod: "cash" | "card" | "bank" | "credit";
  customerName: string;
  customerPhone: string;
  items: { productId: string; name: string; unit: string; price: number; qty: number; available: number }[];
};

export function PosScreen({ editBill }: { editBill: EditableBill | null }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const debouncedSearch = useDebounced(search, 250);

  const { data, loading, error, reload } = useFetch<{ products: Product[]; categories: string[] }>(
    `/api/products${qs({ search: debouncedSearch, category, limit: 300 })}`,
  );

  const [cart, setCart] = useState<CartLine[]>(() =>
    (editBill?.items ?? []).map((item) => ({
      productId: item.productId,
      name: item.name,
      unit: item.unit,
      price: item.price,
      stock: item.available,
      qty: item.qty,
    })),
  );
  const [discount, setDiscount] = useState(editBill?.discount ? String(editBill.discount) : "");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "bank" | "credit">(
    editBill?.paymentMethod ?? "cash",
  );
  const [customerName, setCustomerName] = useState(editBill?.customerName ?? "");
  const [customerPhone, setCustomerPhone] = useState(editBill?.customerPhone ?? "");
  const [saving, setSaving] = useState(false);
  const [savedSale, setSavedSale] = useState<Sale | null>(null);
  const [cartOpen, setCartOpen] = useState(false);

  const totals = useMemo(() => {
    const subTotal = round2(cart.reduce((sum, line) => sum + line.price * line.qty, 0));
    const off = Math.min(Math.max(Number(discount) || 0, 0), subTotal);
    return { subTotal, discount: off, total: round2(subTotal - off) };
  }, [cart, discount]);

  const itemCount = cart.reduce((sum, line) => sum + line.qty, 0);

  function addProduct(product: Product) {
    setCart((current) => {
      const existing = current.find((line) => line.productId === product._id);
      if (existing) {
        if (existing.qty + 1 > product.stock) {
          toast.warning(`Only ${product.stock} ${product.unit} of ${product.name} in stock`);
          return current;
        }
        return current.map((line) =>
          line.productId === product._id ? { ...line, qty: round2(line.qty + 1) } : line,
        );
      }
      if (product.stock <= 0) {
        toast.warning(`${product.name} is out of stock`);
        return current;
      }
      return [
        ...current,
        {
          productId: product._id,
          name: product.name,
          unit: product.unit,
          price: product.salePrice,
          stock: product.stock,
          qty: 1,
        },
      ];
    });
  }

  function updateLine(productId: string, patch: Partial<CartLine>) {
    setCart((current) => current.map((line) => (line.productId === productId ? { ...line, ...patch } : line)));
  }

  function removeLine(productId: string) {
    setCart((current) => current.filter((line) => line.productId !== productId));
  }

  function resetBill() {
    setCart([]);
    setDiscount("");
    setPaymentMethod("cash");
    setCustomerName("");
    setCustomerPhone("");
  }

  async function saveBill() {
    if (!cart.length) {
      toast.warning("Add at least one item first");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        items: cart.map((line) => ({ product: line.productId, qty: line.qty, price: line.price })),
        discount: totals.discount,
        paymentMethod,
        customerName,
        customerPhone,
      };

      if (editBill) {
        const { sale } = await api<{ sale: Sale }>(`/api/sales/${editBill.id}`, {
          method: "PATCH",
          json: payload,
        });
        toast.success(`Bill ${sale.billNo} updated`);
        setCartOpen(false);
        router.push(`/sales/${sale._id}`);
        return;
      }

      const { sale } = await api<{ sale: Sale }>("/api/sales", { json: payload });
      setSavedSale(sale);
      setCartOpen(false);
      resetBill();
      void reload({ quiet: true });
      toast.success(`Bill ${sale.billNo} saved`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const products = data?.products ?? [];

  const cartPanel = (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {cart.length === 0 ? (
          <EmptyState title="No items yet" hint="Tap a product on the left to start the bill." />
        ) : (
          <ul className="divide-y">
            {cart.map((line) => (
              <li key={line.productId} className="space-y-2 px-3 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{line.name}</p>
                    <p className="text-muted-foreground text-xs">
                      {money(line.price)} / {line.unit} · {line.stock} in stock
                    </p>
                  </div>
                  <button
                    onClick={() => removeLine(line.productId)}
                    className="text-muted-foreground hover:text-destructive"
                    aria-label={`Remove ${line.name}`}
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-md border">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 rounded-r-none"
                      onClick={() =>
                        line.qty <= 1
                          ? removeLine(line.productId)
                          : updateLine(line.productId, { qty: round2(line.qty - 1) })
                      }
                      aria-label="Decrease quantity"
                    >
                      <Minus className="size-3.5" />
                    </Button>
                    <Input
                      inputMode="decimal"
                      value={line.qty}
                      onChange={(e) =>
                        updateLine(line.productId, { qty: Math.max(Number(e.target.value) || 0, 0) })
                      }
                      className="h-8 w-14 rounded-none border-x border-y-0 text-center tabular-nums"
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 rounded-l-none"
                      onClick={() =>
                        line.qty + 1 > line.stock
                          ? toast.warning(`Only ${line.stock} ${line.unit} in stock`)
                          : updateLine(line.productId, { qty: round2(line.qty + 1) })
                      }
                      aria-label="Increase quantity"
                    >
                      <Plus className="size-3.5" />
                    </Button>
                  </div>

                  <Input
                    inputMode="decimal"
                    value={line.price}
                    onChange={(e) => updateLine(line.productId, { price: Number(e.target.value) || 0 })}
                    className="h-8 w-24 tabular-nums"
                    aria-label={`Rate for ${line.name}`}
                  />

                  <span className="ml-auto text-sm font-semibold tabular-nums">
                    {money(line.price * line.qty)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3 border-t p-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="discount" className="text-xs">
              Discount
            </Label>
            <Input
              id="discount"
              inputMode="decimal"
              placeholder="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Payment</Label>
            <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as typeof paymentMethod)}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="card">Card</SelectItem>
                <SelectItem value="bank">Bank transfer</SelectItem>
                <SelectItem value="credit">On credit</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Input
            placeholder="Customer name"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
          />
          <Input
            placeholder="Phone"
            inputMode="tel"
            value={customerPhone}
            onChange={(e) => setCustomerPhone(e.target.value)}
          />
        </div>

        <Separator />

        <div className="space-y-1 text-sm">
          <div className="text-muted-foreground flex justify-between">
            <span>Subtotal</span>
            <span className="tabular-nums">{money(totals.subTotal)}</span>
          </div>
          {totals.discount > 0 ? (
            <div className="text-muted-foreground flex justify-between">
              <span>Discount</span>
              <span className="tabular-nums">- {money(totals.discount)}</span>
            </div>
          ) : null}
          <div className="flex justify-between text-base font-semibold">
            <span>Total</span>
            <span className="tabular-nums">{money(totals.total)}</span>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={resetBill}
            disabled={!cart.length || saving}
            className="shrink-0"
            aria-label="Clear bill"
          >
            <Trash2 className="size-4" />
          </Button>
          <Button onClick={saveBill} disabled={!cart.length || saving} className="flex-1">
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {saving ? "Saving…" : `${editBill ? "Update bill" : "Save bill"} · ${money(totals.total)}`}
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-full flex-col lg:h-dvh lg:flex-row">
      {/* Product picker */}
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4 sm:p-6 lg:overflow-hidden">
        {editBill ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm dark:border-amber-900 dark:bg-amber-950">
            <span>
              Editing bill <strong>{editBill.billNo}</strong> — stock is corrected when you save.
            </span>
            <Button variant="ghost" size="sm" onClick={() => router.push(`/sales/${editBill.id}`)}>
              Cancel
            </Button>
          </div>
        ) : null}

        <div className="relative">
          <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
          <Input
            placeholder="Search products by name or code"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
            autoFocus
          />
        </div>

        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {["all", ...(data?.categories ?? [])].map((cat) => (
            <Badge
              key={cat}
              variant={category === cat ? "default" : "secondary"}
              className="shrink-0 cursor-pointer px-3 py-1 capitalize"
              onClick={() => setCategory(cat)}
            >
              {cat === "all" ? "All" : cat}
            </Badge>
          ))}
        </div>

        <div className="min-h-0 flex-1 lg:overflow-y-auto">
          {loading && !data ? (
            <TableSkeleton rows={6} cols={3} />
          ) : error ? (
            <ErrorState message={error} />
          ) : products.length === 0 ? (
            <EmptyState title="No products found" hint="Try another search, or add the product in Inventory." />
          ) : (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
              {products.map((product) => {
                const out = product.stock <= 0;
                const low = !out && product.stock <= product.lowStockAt;
                return (
                  <button
                    key={product._id}
                    onClick={() => addProduct(product)}
                    disabled={out}
                    className={cn(
                      "bg-background flex flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors",
                      out ? "cursor-not-allowed opacity-50" : "hover:border-primary hover:bg-muted/50",
                    )}
                  >
                    <span className="line-clamp-2 text-sm font-medium">{product.name}</span>
                    <span className="text-primary text-sm font-semibold tabular-nums">
                      {money(product.salePrice)}
                    </span>
                    <span
                      className={cn(
                        "text-xs tabular-nums",
                        out ? "text-red-600" : low ? "text-amber-600" : "text-muted-foreground",
                      )}
                    >
                      {out ? "Out of stock" : `${product.stock} ${product.unit} left`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Cart — fixed column on desktop, sheet on phones */}
      <aside className="bg-background hidden w-[380px] shrink-0 border-l lg:flex lg:flex-col">
        <div className="flex items-center gap-2 border-b px-4 py-3">
          <ShoppingCart className="size-4" />
          <span className="font-semibold">Current bill</span>
          {itemCount > 0 ? <Badge variant="secondary">{itemCount}</Badge> : null}
        </div>
        {cartPanel}
      </aside>

      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <div className="bg-background fixed inset-x-0 bottom-16 z-20 border-t p-2 lg:hidden">
          <SheetTrigger asChild>
            <Button className="h-12 w-full justify-between" disabled={!cart.length}>
              <span className="flex items-center gap-2">
                <ShoppingCart className="size-4" />
                {itemCount} item{itemCount === 1 ? "" : "s"}
              </span>
              <span className="tabular-nums">{money(totals.total)}</span>
            </Button>
          </SheetTrigger>
        </div>
        <SheetContent side="bottom" className="flex h-[88dvh] flex-col p-0">
          <SheetHeader className="border-b px-4 py-3">
            <SheetTitle>Current bill</SheetTitle>
          </SheetHeader>
          {cartPanel}
        </SheetContent>
      </Sheet>

      {/* Post-save actions */}
      <Dialog open={Boolean(savedSale)} onOpenChange={(open) => !open && setSavedSale(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Bill {savedSale?.billNo} saved</DialogTitle>
            <DialogDescription>
              {savedSale ? `${money(savedSale.total)} · ${savedSale.items.length} item(s)` : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:justify-start">
            <Button
              onClick={() => savedSale && router.push(`/sales/${savedSale._id}?print=1`)}
              className="flex-1"
            >
              <Printer className="size-4" /> Print
            </Button>
            <Button
              variant="outline"
              onClick={() => savedSale && downloadSalePdf(savedSale)}
              className="flex-1"
            >
              PDF
            </Button>
            <Button variant="ghost" onClick={() => setSavedSale(null)} className="flex-1">
              New bill
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
