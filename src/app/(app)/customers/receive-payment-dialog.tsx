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

/** Takes money off what a customer owes. */
export function ReceivePaymentDialog({
  customer,
  onOpenChange,
  onSaved,
}: {
  customer: { _id: string; name: string; balance: number } | null;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<"cash" | "card" | "bank" | "other">("cash");
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => dayKey());
  const [busy, setBusy] = useState(false);

  const entered = Number(amount) || 0;
  const remaining = customer ? round2(customer.balance - entered) : 0;
  const tooMuch = customer ? entered > customer.balance : false;

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!customer) return;
    if (entered <= 0) {
      toast.warning("Enter the amount received");
      return;
    }
    setBusy(true);
    try {
      await api("/api/customer-payments", {
        json: { customer: customer._id, amount: entered, method, reference, note, date },
      });
      toast.success(`${money(entered)} received from ${customer.name}`);
      setAmount("");
      setReference("");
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
    <Dialog open={Boolean(customer)} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Receive payment</DialogTitle>
          <DialogDescription>
            {customer ? `${customer.name} owes ${money(customer.balance)}` : null}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="receive-amount">Amount received</Label>
            <Input
              id="receive-amount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="tabular-nums"
              autoFocus
            />
            {customer && entered > 0 ? (
              <p className={tooMuch ? "text-xs text-red-600" : "text-muted-foreground text-xs"}>
                {tooMuch
                  ? `That is more than the ${money(customer.balance)} outstanding`
                  : `Balance after this: ${money(remaining)}`}
              </p>
            ) : null}
            {customer && customer.balance > 0 ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAmount(String(customer.balance))}
              >
                Settle full balance
              </Button>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Received as</Label>
              <Select value={method} onValueChange={(v) => setMethod(v as typeof method)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="card">Card</SelectItem>
                  <SelectItem value="bank">Bank</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="receive-date">Date</Label>
              <Input
                id="receive-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="receive-note">Note</Label>
            <Input
              id="receive-note"
              placeholder="Optional"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy || tooMuch}>
              {busy ? "Saving…" : "Receive payment"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
