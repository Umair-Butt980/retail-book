"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Plus, X } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { ProductPicker } from "@/components/shared/product-picker";
import { ProductDialog } from "../inventory/product-dialog";
import { api, errorMessage } from "@/lib/client";
import { money, round2 } from "@/lib/format";
import { dayKey } from "@/lib/date";
import type { Product, Purchase, Vendor } from "@/types";

type Row = { key: string; productId: string; qty: string; costPrice: string };

const newRow = (seq: number): Row => ({
  key: `row-${seq}`,
  productId: "",
  qty: "1",
  costPrice: "",
});

export function PurchaseDialog({
  open,
  onOpenChange,
  purchase,
  vendors,
  products,
  onSaved,
  onProductsChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  purchase: Purchase | null;
  vendors: Vendor[];
  products: Product[];
  onSaved: () => void;
  onProductsChanged?: () => void;
}) {
  const [vendorId, setVendorId] = useState(purchase?.vendor ?? "");
  const [invoiceNo, setInvoiceNo] = useState(purchase?.invoiceNo ?? "");
  const [date, setDate] = useState(() => dayKey(purchase?.date ?? new Date()));
  const [paidAmount, setPaidAmount] = useState(
    purchase ? String(purchase.paidAmount) : "0",
  );
  const [note, setNote] = useState(purchase?.note ?? "");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "bank" | "other">(
    purchase?.paymentMethod ?? "cash",
  );
  const [rows, setRows] = useState<Row[]>(() =>
    purchase
      ? purchase.items.map((item, index) => ({
          key: `row-${index}`,
          productId: item.product,
          qty: String(item.qty),
          costPrice: String(item.costPrice),
        }))
      : [newRow(0)],
  );
  const [seq, setSeq] = useState(rows.length);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const pickerId = (key: string) => `purchase-item-${key}`;
  const qtyId = (key: string) => `purchase-qty-${key}`;
  const costId = (key: string) => `purchase-cost-${key}`;

  function focusById(id: string) {
    // A dropdown returns focus to its own trigger as it closes, and a new row
    // has to paint first — so hand focus over once both have settled.
    setTimeout(() => {
      const el = document.getElementById(id);
      el?.focus();
      if (el instanceof HTMLInputElement) el.select();
    }, 60);
  }

  /**
   * Enter walks the form rather than submitting it, in the order things are
   * laid out: vendor, invoice, date, then each item, then paid and note.
   */
  function focusNext(current: HTMLElement) {
    const root = formRef.current;
    if (!root) return false;
    const fields = Array.from(
      root.querySelectorAll<HTMLElement>(
        'input:not([type="hidden"]), textarea, button[role="combobox"]',
      ),
    ).filter((el) => !el.hasAttribute("disabled") && el.offsetParent !== null);

    const next = fields[fields.indexOf(current) + 1];
    if (!next) return false;
    next.focus();
    if (next instanceof HTMLInputElement) next.select();
    return true;
  }

  // Products created from inside this form, before the parent list refreshes.
  const [justCreated, setJustCreated] = useState<Product[]>([]);
  const [creatingForRow, setCreatingForRow] = useState<string | null>(null);
  const pickable = [
    ...justCreated,
    ...products.filter((p) => !justCreated.some((n) => n._id === p._id)),
  ];

  const total = round2(
    rows.reduce(
      (sum, row) => sum + (Number(row.qty) || 0) * (Number(row.costPrice) || 0),
      0,
    ),
  );
  const paid = Math.min(Number(paidAmount) || 0, total);
  const credit = round2(total - paid);

  function updateRow(key: string, patch: Partial<Row>) {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...patch } : row)),
    );
  }

  function addRow() {
    const row = newRow(seq + 1);
    setRows((current) => [...current, row]);
    setSeq((s) => s + 1);
    return row.key;
  }

  /** Enter moves on instead of submitting; only the Note field saves. */
  function onFieldEnter(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    focusNext(event.currentTarget);
  }

  /** From the last item's cost, Enter starts another item. */
  function onCostEnter(event: React.KeyboardEvent<HTMLInputElement>, row: Row) {
    if (event.key !== "Enter") return;
    event.preventDefault();

    const isLast = rows[rows.length - 1]?.key === row.key;
    if (isLast && row.productId) {
      focusById(pickerId(addRow()));
      return;
    }
    focusNext(event.currentTarget);
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const items = rows
      .filter((row) => row.productId && Number(row.qty) > 0)
      .map((row) => ({
        product: row.productId,
        qty: Number(row.qty),
        costPrice: Number(row.costPrice) || 0,
      }));

    if (!vendorId) {
      toast.warning("Choose the vendor this stock came from");
      return;
    }
    if (!items.length) {
      toast.warning("Add at least one item");
      return;
    }

    setBusy(true);
    try {
      const payload = {
        vendor: vendorId,
        invoiceNo,
        date,
        items,
        paidAmount: paid,
        paymentMethod,
        note,
      };
      if (purchase) {
        await api(`/api/purchases/${purchase._id}`, {
          method: "PATCH",
          json: payload,
        });
        toast.success("Purchase updated");
      } else {
        await api("/api/purchases", { json: payload });
        toast.success("Purchase recorded and stock received");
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
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>
              {purchase ? "Edit purchase" : "Record purchase"}
            </DialogTitle>
            <DialogDescription>
              Stock goes up by these quantities. Anything unpaid is added to the
              vendor&apos;s balance. Press <strong>Enter</strong> to move to the
              next field — from an item&apos;s cost it starts the next item.
            </DialogDescription>
          </DialogHeader>

          <form ref={formRef} onSubmit={submit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2 sm:col-span-1">
                <Label>Vendor</Label>
                <Select
                  value={vendorId}
                  onValueChange={(value) => {
                    setVendorId(value);
                    focusById("purchase-invoice");
                  }}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Choose vendor" />
                  </SelectTrigger>
                  <SelectContent>
                    {vendors.map((vendor) => (
                      <SelectItem key={vendor._id} value={vendor._id}>
                        {vendor.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="purchase-invoice">Invoice no.</Label>
                <Input
                  id="purchase-invoice"
                  placeholder="Optional"
                  value={invoiceNo}
                  onChange={(e) => setInvoiceNo(e.target.value)}
                  onKeyDown={onFieldEnter}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="purchase-date">Date</Label>
                <Input
                  id="purchase-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  onKeyDown={onFieldEnter}
                />
              </div>
            </div>

            <Separator />

            <div className="space-y-2">
              <Label>Items</Label>
              {rows.map((row) => {
                const amount = round2(
                  (Number(row.qty) || 0) * (Number(row.costPrice) || 0),
                );
                return (
                  <div
                    key={row.key}
                    className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[1fr_80px_110px_90px_auto]"
                  >
                    <div className="col-span-1 sm:col-span-1">
                      <ProductPicker
                        triggerId={pickerId(row.key)}
                        products={pickable}
                        value={row.productId}
                        onSelect={(product) => {
                          updateRow(row.key, {
                            productId: product._id,
                            costPrice:
                              row.costPrice || String(product.costPrice),
                          });
                          focusById(qtyId(row.key));
                        }}
                        onCreate={() => setCreatingForRow(row.key)}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="sm:order-last"
                      onClick={() =>
                        setRows((current) =>
                          current.filter((r) => r.key !== row.key),
                        )
                      }
                      disabled={rows.length === 1}
                      aria-label="Remove item"
                    >
                      <X className="size-4" />
                    </Button>
                    <Input
                      id={qtyId(row.key)}
                      inputMode="decimal"
                      placeholder="Qty"
                      value={row.qty}
                      onChange={(e) =>
                        updateRow(row.key, { qty: e.target.value })
                      }
                      onKeyDown={onFieldEnter}
                      className="tabular-nums"
                      aria-label="Quantity"
                    />
                    <Input
                      id={costId(row.key)}
                      inputMode="decimal"
                      placeholder="Cost"
                      value={row.costPrice}
                      onChange={(e) =>
                        updateRow(row.key, { costPrice: e.target.value })
                      }
                      onKeyDown={(e) => onCostEnter(e, row)}
                      className="tabular-nums"
                      aria-label="Cost price"
                    />
                    <div className="text-muted-foreground flex items-center justify-end text-sm tabular-nums">
                      {money(amount, false)}
                    </div>
                  </div>
                );
              })}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addRow}
              >
                <Plus className="size-4" /> Add item
              </Button>
            </div>

            <Separator />

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2">
                <Label htmlFor="purchase-paid">Paid now</Label>
                <Input
                  id="purchase-paid"
                  inputMode="decimal"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  onKeyDown={onFieldEnter}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-2">
                <Label>Paid by</Label>
                <Select
                  value={paymentMethod}
                  onValueChange={(v) =>
                    setPaymentMethod(v as "cash" | "bank" | "other")
                  }
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash from the till</SelectItem>
                    <SelectItem value="bank">Bank transfer</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-muted-foreground text-xs">
                  Only cash affects the counter&apos;s cash.
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="purchase-note">Note</Label>
                <Input
                  id="purchase-note"
                  value={note}
                  placeholder="Enter here saves the purchase"
                  onChange={(e) => setNote(e.target.value)}
                />
              </div>
            </div>

            <div className="bg-muted/50 space-y-1 rounded-lg p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Purchase total</span>
                <span className="font-medium tabular-nums">{money(total)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Paid now</span>
                <span className="tabular-nums">{money(paid)}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span>Added to vendor balance</span>
                <span className="tabular-nums">{money(credit)}</span>
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={busy}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy
                  ? "Saving…"
                  : purchase
                    ? "Save changes"
                    : "Record purchase"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add stock that isn't on the shelf yet, without leaving this form */}
      <ProductDialog
        key={creatingForRow ?? "new-product"}
        open={Boolean(creatingForRow)}
        onOpenChange={(next) => !next && setCreatingForRow(null)}
        product={null}
        onSaved={(saved) => {
          if (saved && creatingForRow) {
            setJustCreated((current) => [saved, ...current]);
            updateRow(creatingForRow, {
              productId: saved._id,
              costPrice: String(saved.costPrice),
            });
          }
          onProductsChanged?.();
          setCreatingForRow(null);
        }}
      />
    </>
  );
}
