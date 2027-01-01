"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { UserRound, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useDebounced, useFetch } from "@/hooks/use-fetch";
import { qs } from "@/lib/client";
import { money } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CustomerWithTotals } from "@/types";

/**
 * A phone number reduced to the digits that identify it, matching how the
 * server stores the lookup key — so "+92 300 1234567" and "0300-1234567" are
 * recognised as the same line here too.
 */
function digitsOf(phone: string) {
  return (phone ?? "").replace(/\D/g, "").replace(/^(?:0092|92|0)/, "");
}

export type PickedCustomer = {
  name: string;
  phone: string;
  address: string;
  /** Set once an existing customer is recognised. */
  matched: CustomerWithTotals | null;
};

/**
 * Name, phone and address for the bill, with a lookup over existing customers.
 * Typing the name or the number searches; choosing a match fills all three and
 * shows what they already owe, so credit is never extended blind.
 */
export function CustomerField({
  value,
  onChange,
}: {
  value: PickedCustomer;
  onChange: (next: PickedCustomer) => void;
}) {
  const [focused, setFocused] = useState<"name" | "phone" | null>(null);
  const [highlight, setHighlight] = useState(0);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const typed = focused === "phone" ? value.phone : value.name;
  const search = useDebounced(typed.trim(), 200);
  const shouldSearch = Boolean(focused) && search.length >= 2 && !value.matched;

  const { data } = useFetch<{ customers: CustomerWithTotals[] }>(
    shouldSearch ? `/api/customers${qs({ search, status: "active", limit: 8 })}` : null,
  );
  // Memoised so the recognition effect below doesn't re-run every render.
  const matches = useMemo(() => data?.customers ?? [], [data]);
  const open = shouldSearch && matches.length > 0;

  /**
   * The server recognises a customer from an exact number or name whether or
   * not the counter picked them from the list, and carries their balance onto
   * the bill. Recognise the same people here, so the screen shows what the
   * printed bill is going to say.
   */
  useEffect(() => {
    if (value.matched || !matches.length) return;
    const typedDigits = digitsOf(value.phone);
    const typedName = value.name.trim().toLowerCase();
    const exact = matches.find((c) =>
      typedDigits
        ? digitsOf(c.phone) === typedDigits
        : Boolean(typedName) && c.name.trim().toLowerCase() === typedName,
    );
    // The typed name and phone are left exactly as keyed; only who they are
    // — and so what they owe — is filled in.
    if (exact) onChange({ ...value, matched: exact });
  }, [matches, value, onChange]);

  function pick(customer: CustomerWithTotals) {
    onChange({
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
      matched: customer,
    });
    setFocused(null);
    setHighlight(0);
  }

  function clear() {
    onChange({ name: "", phone: "", address: "", matched: null });
  }

  /** Editing name or phone means this is no longer the customer we matched. */
  function edit(patch: Partial<Omit<PickedCustomer, "matched">>) {
    onChange({
      name: value.name,
      phone: value.phone,
      address: value.address,
      ...patch,
      matched: null,
    });
    setHighlight(0);
  }

  /** The address alone doesn't change who they are, so the match survives it. */
  function editAddress(address: string) {
    onChange({ ...value, address });
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!open) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setHighlight((h) => Math.min(h + 1, matches.length - 1));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      pick(matches[highlight]);
    } else if (event.key === "Escape") {
      setFocused(null);
    }
  }

  // A click on a suggestion lands after blur, so close on a short delay.
  const handleBlur = () => {
    blurTimer.current = setTimeout(() => setFocused(null), 150);
  };
  const keepOpen = () => {
    if (blurTimer.current) clearTimeout(blurTimer.current);
  };

  return (
    <div className="relative">
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor="pos-customer" className="text-xs">
            Customer
          </Label>
          <Input
            id="pos-customer"
            placeholder="Name"
            autoComplete="off"
            value={value.name}
            onChange={(e) => edit({ name: e.target.value })}
            onFocus={() => setFocused("name")}
            onBlur={handleBlur}
            onKeyDown={onKeyDown}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="pos-phone" className="text-xs">
            Phone
          </Label>
          <Input
            id="pos-phone"
            inputMode="tel"
            autoComplete="off"
            value={value.phone}
            onChange={(e) => edit({ phone: e.target.value })}
            onFocus={() => setFocused("phone")}
            onBlur={handleBlur}
            onKeyDown={onKeyDown}
          />
        </div>
      </div>

      <div className="mt-2 space-y-1">
        <Label htmlFor="pos-address" className="text-xs">
          Address
        </Label>
        <Input
          id="pos-address"
          placeholder="Printed on the bill"
          autoComplete="off"
          value={value.address}
          onChange={(e) => editAddress(e.target.value)}
        />
      </div>

      {open ? (
        <div
          onMouseDown={keepOpen}
          className="bg-popover absolute inset-x-0 top-[72px] z-40 max-h-64 overflow-y-auto rounded-lg border shadow-lg"
        >
          {matches.map((customer, index) => (
            <button
              key={customer._id}
              type="button"
              onMouseEnter={() => setHighlight(index)}
              onClick={() => pick(customer)}
              className={cn(
                "flex w-full items-center gap-2 px-3 py-2 text-left text-sm",
                index === highlight && "bg-muted",
              )}
            >
              <UserRound className="text-muted-foreground size-4 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{customer.name}</span>
                <span className="text-muted-foreground block truncate text-xs">
                  {customer.phone || "no phone"} · {customer.bills} bill
                  {customer.bills === 1 ? "" : "s"}
                </span>
              </span>
              {customer.balance > 0 ? (
                <span className="shrink-0 text-xs font-medium text-amber-600 tabular-nums">
                  owes {money(customer.balance)}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}

      {value.matched ? (
        <div className="bg-muted/50 mt-2 flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-xs">
          <Badge variant="secondary">Returning customer</Badge>
          <span className="tabular-nums">
            {value.matched.bills} bill{value.matched.bills === 1 ? "" : "s"} ·{" "}
            {money(value.matched.totalBilled)} billed
          </span>
          {value.matched.balance > 0 ? (
            <span className="font-medium text-amber-600 tabular-nums">
              owes {money(value.matched.balance)}
            </span>
          ) : (
            <span className="text-muted-foreground">nothing outstanding</span>
          )}
          <button
            type="button"
            onClick={clear}
            className="text-muted-foreground hover:text-foreground ml-auto"
            aria-label="Clear customer"
          >
            <X className="size-3.5" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
