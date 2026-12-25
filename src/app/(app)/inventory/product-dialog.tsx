"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { api, errorMessage } from "@/lib/client";
import type { Product } from "@/types";

/** Suggestions only — the field accepts anything the shop actually uses. */
const COMMON_UNITS = [
  "pcs",
  "kg",
  "gram",
  "litre",
  "ml",
  "metre",
  "foot",
  "dozen",
  "pack",
  "box",
  "bag",
  "bottle",
  "tin",
  "roll",
  "pair",
];

type FormState = {
  name: string;
  sku: string;
  category: string;
  unit: string;
  costPrice: string;
  salePrice: string;
  minPrice: string;
  maxPrice: string;
  stock: string;
  lowStockAt: string;
  active: boolean;
};

const BLANK: FormState = {
  name: "",
  sku: "",
  category: "General",
  unit: "pcs",
  costPrice: "",
  salePrice: "",
  minPrice: "",
  maxPrice: "",
  stock: "0",
  lowStockAt: "5",
  active: true,
};

function toForm(product: Product): FormState {
  return {
    name: product.name,
    sku: product.sku,
    category: product.category,
    unit: product.unit,
    costPrice: String(product.costPrice),
    salePrice: String(product.salePrice),
    minPrice: product.minPrice ? String(product.minPrice) : "",
    maxPrice: product.maxPrice ? String(product.maxPrice) : "",
    stock: String(product.stock),
    lowStockAt: String(product.lowStockAt),
    active: product.active,
  };
}

export function ProductDialog({
  open,
  onOpenChange,
  product,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: Product | null;
  onSaved: () => void;
}) {
  // The parent remounts this dialog on open (via `key`), so the initial state
  // is always the product being edited — no syncing effect needed.
  const [form, setForm] = useState<FormState>(() => (product ? toForm(product) : BLANK));
  const [busy, setBusy] = useState(false);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  // Gentle nudges — the server enforces the hard rules.
  const cost = Number(form.costPrice) || 0;
  const sale = Number(form.salePrice) || 0;
  const min = Number(form.minPrice) || 0;
  const max = Number(form.maxPrice) || 0;
  const priceWarning =
    min && max && min > max
      ? "Minimum is above the maximum."
      : min && cost && min < cost
        ? "Minimum is below the cost price — selling at it loses money."
        : sale && min && sale < min
          ? "The usual sale price is below the minimum."
          : sale && max && sale > max
            ? "The usual sale price is above the maximum."
            : "";

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      const payload = {
        name: form.name,
        sku: form.sku,
        category: form.category || "General",
        unit: form.unit || "pcs",
        costPrice: Number(form.costPrice) || 0,
        salePrice: Number(form.salePrice) || 0,
        minPrice: Number(form.minPrice) || 0,
        maxPrice: Number(form.maxPrice) || 0,
        stock: Number(form.stock) || 0,
        lowStockAt: Number(form.lowStockAt) || 0,
        active: form.active,
      };

      if (product) {
        await api(`/api/products/${product._id}`, { method: "PATCH", json: payload });
        toast.success("Product updated");
      } else {
        await api("/api/products", { json: payload });
        toast.success("Product added");
      }
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{product ? "Edit product" : "Add product"}</DialogTitle>
          <DialogDescription>
            {product
              ? "Changing the stock here is recorded as a stock adjustment."
              : "New products start with the opening stock you enter."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Product name</Label>
            <Input id="name" required value={form.name} onChange={(e) => set("name", e.target.value)} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="sku">Code / SKU</Label>
              <Input
                id="sku"
                placeholder="Optional"
                value={form.sku}
                onChange={(e) => set("sku", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Input id="category" value={form.category} onChange={(e) => set("category", e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-2">
              <Label htmlFor="costPrice">Cost price</Label>
              <Input
                id="costPrice"
                inputMode="decimal"
                value={form.costPrice}
                onChange={(e) => set("costPrice", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="salePrice">Sale price</Label>
              <Input
                id="salePrice"
                inputMode="decimal"
                value={form.salePrice}
                onChange={(e) => set("salePrice", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="unit">Sold by</Label>
              <Input
                id="unit"
                list="unit-options"
                placeholder="pcs"
                value={form.unit}
                onChange={(e) => set("unit", e.target.value)}
              />
              <datalist id="unit-options">
                {COMMON_UNITS.map((unit) => (
                  <option key={unit} value={unit} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="space-y-2 rounded-lg border p-3">
            <Label>Price limits at the counter</Label>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="minPrice" className="text-muted-foreground text-xs">
                  Never sell below
                </Label>
                <Input
                  id="minPrice"
                  inputMode="decimal"
                  placeholder="No limit"
                  value={form.minPrice}
                  onChange={(e) => set("minPrice", e.target.value)}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="maxPrice" className="text-muted-foreground text-xs">
                  Never sell above
                </Label>
                <Input
                  id="maxPrice"
                  inputMode="decimal"
                  placeholder="No limit"
                  value={form.maxPrice}
                  onChange={(e) => set("maxPrice", e.target.value)}
                  className="tabular-nums"
                />
              </div>
            </div>
            <p className="text-muted-foreground text-xs">
              The billing screen refuses a rate outside these. Leave blank for no limit.
            </p>
            {priceWarning ? <p className="text-xs text-amber-600">{priceWarning}</p> : null}
          </div>

          <p className="text-muted-foreground -mt-2 text-xs">
            &ldquo;Sold by&rdquo; is how you count this item at the counter — pieces, kilos, bottles,
            dozens. It shows next to the quantity on the bill, e.g. &ldquo;2 {form.unit || "pcs"}&rdquo;.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="stock">Stock in hand</Label>
              <Input
                id="stock"
                inputMode="decimal"
                value={form.stock}
                onChange={(e) => set("stock", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lowStockAt">Low stock alert at</Label>
              <Input
                id="lowStockAt"
                inputMode="decimal"
                value={form.lowStockAt}
                onChange={(e) => set("lowStockAt", e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border px-3 py-2">
            <div>
              <Label htmlFor="active">Available for sale</Label>
              <p className="text-muted-foreground text-xs">Hidden from the bill screen when off.</p>
            </div>
            <Switch id="active" checked={form.active} onCheckedChange={(v) => set("active", v)} />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : product ? "Save changes" : "Add product"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
