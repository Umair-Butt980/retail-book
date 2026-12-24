"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { api, errorMessage } from "@/lib/client";
import { dayKey } from "@/lib/date";
import type { Expense } from "@/types";

export const EXPENSE_CATEGORIES = [
  "Rent",
  "Utilities",
  "Salary",
  "Transport",
  "Supplies",
  "Maintenance",
  "Food & Tea",
  "Misc",
];

export function ExpenseDialog({
  open,
  onOpenChange,
  expense,
  defaultDay,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  expense: Expense | null;
  defaultDay?: string;
  onSaved: () => void;
}) {
  const [category, setCategory] = useState(expense?.category ?? "Misc");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [note, setNote] = useState(expense?.note ?? "");
  const [date, setDate] = useState(() => dayKey(expense?.date ?? defaultDay ?? new Date()));
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = Number(amount) || 0;
    if (value <= 0) {
      toast.warning("Enter the amount spent");
      return;
    }
    setBusy(true);
    try {
      const payload = { category, amount: value, note, date };
      if (expense) {
        await api(`/api/expenses/${expense._id}`, { method: "PATCH", json: payload });
        toast.success("Expense updated");
      } else {
        await api("/api/expenses", { json: payload });
        toast.success("Expense added");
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{expense ? "Edit expense" : "Add expense"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="expense-amount">Amount</Label>
            <Input
              id="expense-amount"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              autoFocus
              className="tabular-nums"
            />
          </div>

          <div className="space-y-2">
            <Label>Category</Label>
            <div className="flex flex-wrap gap-2">
              {EXPENSE_CATEGORIES.map((item) => (
                <Badge
                  key={item}
                  variant={category === item ? "default" : "secondary"}
                  className="cursor-pointer px-3 py-1"
                  onClick={() => setCategory(item)}
                >
                  {item}
                </Badge>
              ))}
            </div>
            <Input
              placeholder="Or type your own"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="expense-date">Date</Label>
            <Input
              id="expense-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="expense-note">Note</Label>
            <Input
              id="expense-note"
              placeholder="What was it for?"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
              Cancel
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Saving…" : expense ? "Save changes" : "Add expense"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
