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
import { api, errorMessage } from "@/lib/client";
import { qty as formatQty } from "@/lib/format";
import type { Product } from "@/types";

/** Quick +/- correction for damaged goods, recounts and shrinkage. */
export function StockDialog({
  product,
  onOpenChange,
  onSaved,
}: {
  product: Product | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [change, setChange] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const delta = Number(change) || 0;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!product) return;
    if (delta === 0) {
      toast.warning("Enter how much to add or remove");
      return;
    }
    setBusy(true);
    try {
      await api(`/api/products/${product._id}/stock`, { json: { change: delta, note } });
      toast.success("Stock updated");
      setChange("");
      setNote("");
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={Boolean(product)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Adjust stock</DialogTitle>
          <DialogDescription>
            {product
              ? `${product.name} — currently ${formatQty(product.stock, product.unit)} in hand.`
              : null}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="change">Add (+) or remove (−)</Label>
            <Input
              id="change"
              inputMode="decimal"
              placeholder="e.g. 12 or -3"
              value={change}
              onChange={(e) => setChange(e.target.value)}
              autoFocus
            />
            {product && delta !== 0 ? (
              <p className="text-muted-foreground text-xs">
                New stock will be {formatQty(product.stock + delta, product.unit)}
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="note">Reason</Label>
            <Input
              id="note"
              placeholder="Damaged, recount, sample…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Update stock"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
