"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CornerDownLeft, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useDebounced, useFetch } from "@/hooks/use-fetch";
import { ProductDialog } from "../inventory/product-dialog";
import { CustomerField, type PickedCustomer } from "./customer-field";
import { api, errorMessage, qs } from "@/lib/client";
import { money, round2 } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Product, Sale } from "@/types";

type CartLine = {
  productId: string;
  name: string;
  unit: string;
  price: number;
  /** Ceiling for this line — shelf stock plus whatever this bill already took. */
  stock: number;
  qty: number;
  /** Floor price from the product; 0 means no limit. */
  minPrice: number;
};

export type EditableBill = {
  id: string;
  billNo: string;
  discount: number;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  previousBalance: number;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: {
    productId: string;
    name: string;
    unit: string;
    price: number;
    qty: number;
    available: number;
    minPrice: number;
  }[];
};

export type PaymentMethod = "cash" | "card" | "bank";

/** Keeps a reserved number with the tab, so refreshing doesn't burn another. */
const RESERVED_KEY = "retail-book:reserved-bill-no";

export function PosScreen({
  editBill,
  isAdmin,
}: {
  editBill: EditableBill | null;
  isAdmin: boolean;
}) {
  const router = useRouter();

  // The bill's number is claimed as soon as the screen opens, so two tills
  // writing at once can never land on the same one.
  const [billNo, setBillNo] = useState<string | null>(editBill?.billNo ?? null);

  useEffect(() => {
    if (editBill) return;
    let cancelled = false;

    async function claim() {
      const held = sessionStorage.getItem(RESERVED_KEY);
      if (held) {
        if (!cancelled) setBillNo(held);
        return;
      }
      try {
        const { billNo: next } = await api<{ billNo: string }>(
          "/api/sales/reserve",
          {
            method: "POST",
          },
        );
        if (cancelled) return;
        sessionStorage.setItem(RESERVED_KEY, next);
        setBillNo(next);
      } catch {
        // Not fatal — the server allocates a number when the bill is saved.
      }
    }

    void claim();
    return () => {
      cancelled = true;
    };
  }, [editBill]);

  // --- item picker -------------------------------------------------------
  const [search, setSearch] = useState("");
  const [highlight, setHighlight] = useState(0);
  const [picked, setPicked] = useState<Product | null>(null);
  const [qtyInput, setQtyInput] = useState("1");
  const [rateInput, setRateInput] = useState("");
  const debouncedSearch = useDebounced(search, 200);

  const searchRef = useRef<HTMLInputElement>(null);
  const qtyRef = useRef<HTMLInputElement>(null);

  const { data, reload: reloadProducts } = useFetch<{
    products: Product[];
    categories: string[];
  }>(`/api/products${qs({ search: debouncedSearch, limit: 50 })}`);
  const results = data?.products ?? [];
  const showResults = search.trim().length > 0 && !picked;

  // --- the bill ----------------------------------------------------------
  const [cart, setCart] = useState<CartLine[]>(() =>
    (editBill?.items ?? []).map((item) => ({
      productId: item.productId,
      name: item.name,
      unit: item.unit,
      price: item.price,
      stock: item.available,
      qty: item.qty,
      minPrice: item.minPrice,
    })),
  );
  const [discount, setDiscount] = useState(
    editBill?.discount ? String(editBill.discount) : "",
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    editBill?.paymentMethod ?? "cash",
  );
  const [customer, setCustomer] = useState<PickedCustomer>({
    name: editBill?.customerName ?? "",
    phone: editBill?.customerPhone ?? "",
    address: editBill?.customerAddress ?? "",
    matched: null,
  });
  /**
   * What was handed over. `null` means the bill is being settled in full —
   * the usual case, so the counter types nothing at all.
   */
  const [received, setReceived] = useState<string | null>(
    editBill ? String(editBill.paidAmount) : null,
  );
  const [saving, setSaving] = useState(false);
  const [creatingProduct, setCreatingProduct] = useState(false);

  // What this customer owed before today. An edited bill keeps the figure it
  // was written with, so reprinting it doesn't rewrite history.
  const previousBalance = editBill
    ? editBill.previousBalance
    : (customer.matched?.balance ?? 0);

  const totals = useMemo(() => {
    const subTotal = round2(
      cart.reduce((sum, line) => sum + line.price * line.qty, 0),
    );
    const off = Math.min(Math.max(Number(discount) || 0, 0), subTotal);
    const total = round2(subTotal - off);
    const grandTotal = round2(total + previousBalance);
    const paid =
      received === null
        ? grandTotal
        : round2(Math.min(Math.max(Number(received) || 0, 0), grandTotal));
    return {
      subTotal,
      discount: off,
      total,
      grandTotal,
      paid,
      balance: round2(grandTotal - paid),
    };
  }, [cart, discount, previousBalance, received]);

  const totalQty = round2(cart.reduce((sum, line) => sum + line.qty, 0));

  /**
   * The same rule the server enforces, applied as the rate is typed so the
   * counter hears about it before saving. The owner isn't held to the floor.
   */
  function priceError(
    product: { name: string; minPrice: number },
    price: number,
  ): string | null {
    if (isAdmin) return null;
    if (product.minPrice > 0 && price < product.minPrice) {
      return `${product.name} cannot be sold below ${money(product.minPrice)}`;
    }
    return null;
  }

  /** Picking an item moves focus to quantity — the counter never reaches for the mouse. */
  function choose(product: Product) {
    if (product.stock <= 0) {
      toast.warning(`${product.name} is out of stock`);
      return;
    }
    setPicked(product);
    setSearch(product.name);
    setRateInput(String(product.salePrice));
    setQtyInput("1");
    setHighlight(0);
    requestAnimationFrame(() => qtyRef.current?.select());
  }

  function clearPick() {
    setPicked(null);
    setSearch("");
    setQtyInput("1");
    setRateInput("");
    setHighlight(0);
    searchRef.current?.focus();
  }

  function addToBill() {
    if (!picked) {
      toast.warning("Search for an item first");
      searchRef.current?.focus();
      return;
    }
    const qty = round2(Number(qtyInput) || 0);
    const price = round2(Number(rateInput) || 0);
    if (qty <= 0) {
      toast.warning("Enter a quantity");
      qtyRef.current?.select();
      return;
    }

    const bad = priceError(picked, price);
    if (bad) {
      toast.error(bad);
      return;
    }

    const already =
      cart.find((line) => line.productId === picked._id)?.qty ?? 0;
    if (already + qty > picked.stock) {
      toast.warning(
        `Only ${picked.stock} ${picked.unit} of ${picked.name} in stock${already ? ` (${already} already on this bill)` : ""}`,
      );
      qtyRef.current?.select();
      return;
    }

    setCart((current) => {
      const existing = current.find((line) => line.productId === picked._id);
      if (existing && existing.price === price) {
        return current.map((line) =>
          line.productId === picked._id
            ? { ...line, qty: round2(line.qty + qty) }
            : line,
        );
      }
      if (existing) {
        // Same product at a different rate replaces the old line's rate.
        return current.map((line) =>
          line.productId === picked._id
            ? { ...line, qty: round2(line.qty + qty), price }
            : line,
        );
      }
      return [
        ...current,
        {
          productId: picked._id,
          name: picked.name,
          unit: picked.unit,
          price,
          stock: picked.stock,
          qty,
          minPrice: picked.minPrice,
        },
      ];
    });

    clearPick();
  }

  function updateLine(productId: string, patch: Partial<CartLine>) {
    setCart((current) =>
      current.map((line) =>
        line.productId === productId ? { ...line, ...patch } : line,
      ),
    );
  }

  function removeLine(productId: string) {
    setCart((current) =>
      current.filter((line) => line.productId !== productId),
    );
  }

  function resetBill() {
    setCart([]);
    setDiscount("");
    setPaymentMethod("cash");
    setReceived(null);
    setCustomer({ name: "", phone: "", address: "", matched: null });
    clearPick();
  }

  async function saveBill() {
    if (!cart.length) {
      toast.warning("Add at least one item first");
      return;
    }
    // Credit has to be owed by somebody — the server refuses it otherwise.
    if (totals.balance > 0 && !customer.name.trim() && !customer.phone.trim()) {
      toast.error("Add a customer name or phone before leaving any amount unpaid");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        items: cart.map((line) => ({
          product: line.productId,
          qty: line.qty,
          price: line.price,
        })),
        discount: totals.discount,
        paymentMethod,
        paidAmount: totals.paid,
        customerName: customer.name,
        customerPhone: customer.phone,
        customerAddress: customer.address,
      };

      const { sale } = editBill
        ? await api<{ sale: Sale }>(`/api/sales/${editBill.id}`, {
            method: "PATCH",
            json: payload,
          })
        : await api<{ sale: Sale }>("/api/sales", { json: payload });

      // The number has been used up; the next bill claims a fresh one.
      sessionStorage.removeItem(RESERVED_KEY);
      toast.success(`Bill ${sale.billNo} ${editBill ? "updated" : "saved"}`);
      resetBill();
      router.push(`/sales/${sale._id}?print=1`);
    } catch (err) {
      toast.error(errorMessage(err));
      setSaving(false);
    }
  }

  function onSearchKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!showResults || results.length === 0) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlight((h) => Math.min(h + 1, results.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(results[highlight]);
    } else if (event.key === "Escape") {
      clearPick();
    }
  }

  return (
    <div className="flex min-h-full w-full flex-col gap-4 p-4 sm:p-6 lg:flex-row">
      {/* Items and the bill lines */}
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {editBill ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm dark:border-amber-900 dark:bg-amber-950">
            <span>
              Editing bill <strong>{editBill.billNo}</strong> — stock is
              corrected when you save.
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push(`/sales/${editBill.id}`)}
            >
              Cancel
            </Button>
          </div>
        ) : null}

        {/* Add-item row: search → qty → rate → add */}
        <div className="bg-background rounded-xl border p-3">
          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_8rem_auto]">
            <div className="relative min-w-0">
              <Label
                htmlFor="pos-search"
                className="text-muted-foreground mb-1 text-xs"
              >
                Item
              </Label>
              <Search className="text-muted-foreground pointer-events-none absolute top-[34px] left-3 size-4" />
              <Input
                id="pos-search"
                ref={searchRef}
                placeholder="Type to search, then press Enter"
                value={search}
                autoFocus
                autoComplete="off"
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPicked(null);
                  setHighlight(0);
                }}
                onKeyDown={onSearchKeyDown}
                className="h-11 pl-9 text-base"
              />
              {picked ? (
                <button
                  type="button"
                  onClick={clearPick}
                  className="text-muted-foreground hover:text-foreground absolute top-[34px] right-2 flex size-7 items-center justify-center"
                  aria-label="Clear item"
                >
                  <X className="size-4" />
                </button>
              ) : null}

              {showResults ? (
                <div className="bg-popover absolute top-[76px] right-0 left-0 z-30 max-h-72 overflow-y-auto rounded-lg border shadow-lg">
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => setCreatingProduct(true)}
                    className="hover:bg-muted flex w-full items-center gap-2 border-b px-3 py-2 text-left text-sm font-medium"
                  >
                    <Plus className="size-4" /> Add new product
                  </button>
                  {results.length === 0 ? (
                    <p className="text-muted-foreground p-3 text-sm">
                      No item found.
                    </p>
                  ) : (
                    results.map((product, index) => (
                      <button
                        key={product._id}
                        type="button"
                        onMouseEnter={() => setHighlight(index)}
                        onClick={() => choose(product)}
                        disabled={product.stock <= 0}
                        className={cn(
                          "flex w-full items-center gap-3 px-3 py-2 text-left text-sm",
                          index === highlight && "bg-muted",
                          product.stock <= 0 && "cursor-not-allowed opacity-50",
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">
                          {product.name}
                          {product.sku ? (
                            <span className="text-muted-foreground ml-2 text-xs uppercase">
                              {product.sku}
                            </span>
                          ) : null}
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {money(product.salePrice)}
                        </span>
                        <span
                          className={cn(
                            "w-24 shrink-0 text-right text-xs tabular-nums",
                            product.stock <= 0
                              ? "text-red-600"
                              : product.stock <= product.lowStockAt
                                ? "text-amber-600"
                                : "text-muted-foreground",
                          )}
                        >
                          {product.stock <= 0
                            ? "Out of stock"
                            : `${product.stock} ${product.unit}`}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
            </div>

            <div>
              <Label
                htmlFor="pos-qty"
                className="text-muted-foreground mb-1 text-xs"
              >
                Quantity
              </Label>
              <Input
                id="pos-qty"
                ref={qtyRef}
                inputMode="decimal"
                value={qtyInput}
                onChange={(e) => setQtyInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addToBill();
                  }
                }}
                className="h-11 text-center text-base tabular-nums"
              />
            </div>

            <div>
              <Label
                htmlFor="pos-rate"
                className="text-muted-foreground mb-1 text-xs"
              >
                Rate
              </Label>
              <Input
                id="pos-rate"
                inputMode="decimal"
                value={rateInput}
                placeholder={picked ? String(picked.salePrice) : "—"}
                title={
                  picked && !isAdmin && picked.minPrice > 0
                    ? `Cannot go below ${money(picked.minPrice)}`
                    : undefined
                }
                onChange={(e) => setRateInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addToBill();
                  }
                }}
                className={cn(
                  "h-11 text-right text-base tabular-nums",
                  picked &&
                    priceError(picked, Number(rateInput) || 0) &&
                    "border-red-500 text-red-600",
                )}
              />
            </div>

            <div className="flex items-end">
              <Button
                onClick={addToBill}
                className="h-11 w-full sm:w-auto"
                disabled={!picked}
              >
                <Plus className="size-4" /> Add
              </Button>
            </div>
          </div>

          <p className="text-muted-foreground mt-2 flex items-center gap-1 text-xs">
            <CornerDownLeft className="size-3" />
            Type the item, <strong>Enter</strong> to pick it, type the quantity,{" "}
            <strong>Enter</strong> to add.
          </p>
        </div>

        {/* The bill, in the same shape as the printed one */}
        <div className="bg-background min-h-0 flex-1 overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 sticky top-0">
              <tr className="text-left">
                <th className="w-12 px-3 py-2 font-semibold">Sr.</th>
                <th className="px-3 py-2 font-semibold">Item Description</th>
                <th className="w-32 px-3 py-2 text-right font-semibold">
                  Quantity
                </th>
                <th className="w-32 px-3 py-2 text-right font-semibold">
                  Rate
                </th>
                <th className="w-32 px-3 py-2 text-right font-semibold">
                  Amount
                </th>
                <th className="w-10 px-2" />
              </tr>
            </thead>
            <tbody>
              {cart.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="text-muted-foreground px-3 py-12 text-center text-sm"
                  >
                    No items yet. Search above to start the bill.
                  </td>
                </tr>
              ) : (
                cart.map((line, index) => (
                  <tr key={line.productId} className="border-t">
                    <td className="text-muted-foreground px-3 py-2 tabular-nums">
                      {index + 1}
                    </td>
                    <td className="px-3 py-2">
                      <span className="font-medium">{line.name}</span>
                      <span className="text-muted-foreground ml-2 text-xs">
                        {line.stock} {line.unit} in stock
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        inputMode="decimal"
                        value={line.qty}
                        onChange={(e) =>
                          updateLine(line.productId, {
                            qty: Math.max(Number(e.target.value) || 0, 0),
                          })
                        }
                        onBlur={() => {
                          if (line.qty > line.stock) {
                            toast.warning(
                              `Only ${line.stock} ${line.unit} in stock`,
                            );
                            updateLine(line.productId, { qty: line.stock });
                          }
                        }}
                        className="h-9 text-right tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Input
                        inputMode="decimal"
                        value={line.price}
                        onChange={(e) =>
                          updateLine(line.productId, {
                            price: Math.max(Number(e.target.value) || 0, 0),
                          })
                        }
                        onBlur={() => {
                          const bad = priceError(line, line.price);
                          if (!bad) return;
                          // Snap back to the lowest this one may be sold at.
                          toast.error(bad);
                          updateLine(line.productId, { price: line.minPrice });
                        }}
                        className={cn(
                          "h-9 text-right tabular-nums",
                          priceError(line, line.price) &&
                            "border-red-500 text-red-600",
                        )}
                      />
                    </td>
                    <td className="px-3 py-2 text-right font-medium tabular-nums">
                      {money(line.price * line.qty)}
                    </td>
                    <td className="px-2 py-2 text-right">
                      <button
                        onClick={() => removeLine(line.productId)}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label={`Remove ${line.name}`}
                      >
                        <X className="size-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {cart.length > 0 ? (
              <tfoot className="bg-muted/50 border-t-2">
                <tr>
                  <td
                    colSpan={2}
                    className="px-3 py-2 text-right font-semibold"
                  >
                    Total :
                  </td>
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {totalQty}
                  </td>
                  <td />
                  <td className="px-3 py-2 text-right font-semibold tabular-nums">
                    {money(totals.subTotal)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
      </div>

      {/* Checkout */}
      <aside className="bg-background w-full shrink-0 self-start rounded-xl border p-4 lg:sticky lg:top-6 lg:w-80">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-semibold">Finish bill</h2>
          <span className="text-muted-foreground text-sm tabular-nums">
            {billNo ? `Bill No ${billNo}` : "…"}
          </span>
        </div>

        <div className="mt-3">
          <CustomerField value={customer} onChange={setCustomer} />
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor="pos-discount" className="text-xs">
              Discount
            </Label>
            <Input
              id="pos-discount"
              inputMode="decimal"
              placeholder="0"
              value={discount}
              onChange={(e) => setDiscount(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Paid by</Label>
            <Select
              value={paymentMethod}
              onValueChange={(v) => setPaymentMethod(v as PaymentMethod)}
            >
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cash">Cash</SelectItem>
                <SelectItem value="card">Card</SelectItem>
                <SelectItem value="bank">Bank transfer</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Separator className="my-3" />

        <div className="space-y-1 text-sm">
          <div className="text-muted-foreground flex justify-between">
            <span>Items</span>
            <span className="tabular-nums">
              {cart.length} ({totalQty} qty)
            </span>
          </div>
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
          {previousBalance > 0 ? (
            <>
              <div className="flex justify-between font-medium">
                <span>This bill</span>
                <span className="tabular-nums">{money(totals.total)}</span>
              </div>
              <div className="flex justify-between text-amber-600">
                <span>Previous balance</span>
                <span className="tabular-nums">
                  + {money(previousBalance)}
                </span>
              </div>
            </>
          ) : null}
          <div className="flex justify-between text-xl font-bold">
            <span>{previousBalance > 0 ? "Grand total" : "Total"}</span>
            <span className="tabular-nums">{money(totals.grandTotal)}</span>
          </div>
        </div>

        {/* What they actually hand over; anything short goes on their credit. */}
        <div className="mt-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="pos-received" className="text-xs">
              Received
            </Label>
            {received !== null ? (
              <button
                type="button"
                onClick={() => setReceived(null)}
                className="text-muted-foreground hover:text-foreground text-xs underline"
              >
                Paid in full
              </button>
            ) : null}
          </div>
          <Input
            id="pos-received"
            inputMode="decimal"
            value={received ?? String(totals.grandTotal)}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setReceived(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                saveBill();
              }
            }}
            className="h-11 text-right text-base tabular-nums"
          />
        </div>

        <div
          className={cn(
            "mt-2 flex justify-between text-sm font-semibold",
            totals.balance > 0 && "text-amber-600",
          )}
        >
          <span>{totals.balance > 0 ? "Goes on credit" : "Nothing owing"}</span>
          <span className="tabular-nums">{money(totals.balance)}</span>
        </div>

        {totals.balance > 0 &&
        !customer.name.trim() &&
        !customer.phone.trim() ? (
          <p className="mt-2 text-xs text-amber-600">
            Add a name or phone so this credit can be tracked.
          </p>
        ) : null}

        <div className="mt-4 flex gap-2">
          <Button
            variant="outline"
            size="lg"
            onClick={resetBill}
            disabled={!cart.length || saving}
            aria-label="Clear bill"
          >
            <Trash2 className="size-4" />
          </Button>
          <Button
            size="lg"
            onClick={saveBill}
            disabled={!cart.length || saving}
            className="flex-1"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {saving ? "Saving…" : editBill ? "Update & print" : "Save & print"}
          </Button>
        </div>

        {picked ? (
          <div className="mt-3 space-y-1">
            <Badge variant="secondary" className="w-full justify-center">
              {picked.name} selected — enter quantity
            </Badge>
            {!isAdmin && picked.minPrice > 0 ? (
              <p className="text-muted-foreground text-center text-xs">
                Minimum rate {money(picked.minPrice)}
              </p>
            ) : null}
          </div>
        ) : null}
      </aside>

      {/* Add stock that isn't on the shelf yet, without leaving the bill */}
      <ProductDialog
        key={creatingProduct ? "new-product" : "closed"}
        open={creatingProduct}
        onOpenChange={setCreatingProduct}
        product={null}
        onSaved={(saved) => {
          setCreatingProduct(false);
          void reloadProducts({ quiet: true });
          if (!saved) return;
          // Pick it straight away so the counter can key the quantity. A
          // product created with no opening stock can't be sold yet.
          if (saved.stock > 0) choose(saved);
          else
            toast.warning(
              `${saved.name} was added, but has no stock to sell yet`,
            );
        }}
      />
    </div>
  );
}
