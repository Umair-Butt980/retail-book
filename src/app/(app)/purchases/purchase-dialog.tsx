"use client";

import { useState } from "react";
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
    setRows((current) => [...current, newRow(seq + 1)]);
    setSeq((s) => s + 1);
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
              vendor&apos;s balance.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submit} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-2 sm:col-span-1">
                <Label>Vendor</Label>
                <Select value={vendorId} onValueChange={setVendorId}>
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
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="purchase-date">Date</Label>
                <Input
                  id="purchase-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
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
                        products={pickable}
                        value={row.productId}
                        onSelect={(product) =>
                          updateRow(row.key, {
                            productId: product._id,
                            costPrice:
                              row.costPrice || String(product.costPrice),
                          })
                        }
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
                      inputMode="decimal"
                      placeholder="Qty"
                      value={row.qty}
                      onChange={(e) =>
                        updateRow(row.key, { qty: e.target.value })
                      }
                      className="tabular-nums"
                      aria-label="Quantity"
                    />
                    <Input
                      inputMode="decimal"
                      placeholder="Cost"
                      value={row.costPrice}
                      onChange={(e) =>
                        updateRow(row.key, { costPrice: e.target.value })
                      }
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
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="purchase-note">Note</Label>
                <Input
                  id="purchase-note"
                  value={note}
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
