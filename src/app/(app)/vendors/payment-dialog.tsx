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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, errorMessage } from "@/lib/client";
import { money, round2 } from "@/lib/format";
import { dayKey } from "@/lib/date";

/** Records a payment against a vendor's credit balance. */
export function PaymentDialog({
  vendor,
  onOpenChange,
  onSaved,
}: {
  vendor: { _id: string; name: string; balance: number } | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"cash" | "bank" | "cheque" | "other">("cash");
  const [reference, setReference] = useState("");
  const [date, setDate] = useState(() => dayKey());
  const [busy, setBusy] = useState(false);

  const entered = Number(amount) || 0;
  const remaining = vendor ? round2(vendor.balance - entered) : 0;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!vendor) return;
    if (entered <= 0) {
      toast.warning("Enter the amount paid");
      return;
    }
    setBusy(true);
    try {
      await api("/api/vendor-payments", {
        json: { vendor: vendor._id, amount: entered, method, reference, date },
      });
      toast.success(`${money(entered)} paid to ${vendor.name}`);
      setAmount("");
      setReference("");
      onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={Boolean(vendor)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Pay vendor</DialogTitle>
          <DialogDescription>
            {vendor ? `${vendor.name} — outstanding ${money(vendor.balance)}` : null}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pay-amount">Amount paid</Label>
            <Input
              id="pay-amount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
            />
            {vendor && entered > 0 ? (
              <p className="text-muted-foreground text-xs">
                Balance after this payment: {money(remaining)}
              </p>
            ) : null}
            {vendor && vendor.balance > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAmount(String(vendor.balance))}
              >
                Pay full balance
              </Button>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Method</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as typeof method)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="bank">Bank</SelectItem>
                  <SelectItem value="cheque">Cheque</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pay-date">Date</Label>
              <Input id="pay-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pay-ref">Reference</Label>
            <Input
              id="pay-ref"
              placeholder="Cheque no, slip no…"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : "Record payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
