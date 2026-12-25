"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { PageHeader, PageShell } from "@/components/shared/page-header";
import { ShopLogo } from "@/components/shop-provider";
import { api, errorMessage } from "@/lib/client";
import { CURRENCY } from "@/lib/currency";
import { initialsFor, type ShopSettings } from "@/lib/shop-config";

export function SettingsScreen({
  initialShop,
  initialNextBillNo,
}: {
  initialShop: ShopSettings;
  initialNextBillNo: number;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialShop.name);
  const [initials, setInitials] = useState(initialShop.initials);
  const [phone, setPhone] = useState(initialShop.phone);
  const [address, setAddress] = useState(initialShop.address);
  const [billFooter, setBillFooter] = useState(initialShop.billFooter);
  const [nextBillNo, setNextBillNo] = useState(String(initialNextBillNo));
  const [busy, setBusy] = useState(false);

  // Blank initials follow the name, so most owners never touch the field.
  const [initialsTouched, setInitialsTouched] = useState(
    Boolean(initialShop.initials),
  );
  const effectiveInitials =
    initialsTouched && initials ? initials : initialsFor(name);

  const preview: ShopSettings = {
    name,
    initials: effectiveInitials,
    phone,
    address,
    billFooter,
  };

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/api/settings", {
        method: "PATCH",
        json: {
          name,
          initials: initialsTouched ? initials : "",
          phone,
          address,
          billFooter,
          // Only send it when the owner actually changed the sequence.
          ...(Number(nextBillNo) && Number(nextBillNo) !== initialNextBillNo
            ? { nextBillNo: Number(nextBillNo) }
            : {}),
        },
      });
      toast.success("Shop details saved");
      // The header, login screen and bills all read this from the server.
      router.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell>
      <PageHeader
        title="Shop settings"
        description="Your shop's name and logo, used on the sign-in screen, the header and every bill."
      />

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Shop details</CardTitle>
            <CardDescription>
              Changes apply everywhere as soon as you save.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={save} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="shop-name">Shop name</Label>
                <Input
                  id="shop-name"
                  required
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="shop-initials">Logo initials</Label>
                <div className="flex items-center gap-3">
                  <ShopLogo shop={preview} size="md" />
                  <Input
                    id="shop-initials"
                    maxLength={3}
                    placeholder={initialsFor(name)}
                    value={initialsTouched ? initials : ""}
                    onChange={(e) => {
                      setInitials(e.target.value.toUpperCase());
                      setInitialsTouched(true);
                    }}
                    className="w-28 text-center font-semibold tracking-widest uppercase"
                  />
                  {initialsTouched ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setInitialsTouched(false);
                        setInitials("");
                      }}
                    >
                      Use name
                    </Button>
                  ) : null}
                </div>
                <p className="text-muted-foreground text-xs">
                  Up to 3 letters. Left blank, it follows the shop name.
                </p>
              </div>

              <Separator />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="shop-phone">Phone</Label>
                  <Input
                    id="shop-phone"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="shop-address">Address</Label>
                  <Textarea
                    id="shop-address"
                    rows={2}
                    maxLength={240}
                    placeholder={
                      "127-New Alamgir Market, Shahalam Market\nLahore"
                    }
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                  <p className="text-muted-foreground text-xs">
                    Each line prints as its own line at the foot of a bill.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="shop-footer">Closing line</Label>
                <Textarea
                  id="shop-footer"
                  rows={2}
                  maxLength={160}
                  placeholder="Thank you for choosing us."
                  value={billFooter}
                  onChange={(e) => setBillFooter(e.target.value)}
                />
                <p className="text-muted-foreground text-xs">
                  Printed centred at the very bottom of every bill.
                </p>
              </div>

              <Separator />

              <div className="space-y-2">
                <Label htmlFor="shop-billno">Next bill number</Label>
                <Input
                  id="shop-billno"
                  inputMode="numeric"
                  value={nextBillNo}
                  onChange={(e) =>
                    setNextBillNo(e.target.value.replace(/[^0-9]/g, ""))
                  }
                  className="w-48 tabular-nums"
                />
                <p className="text-muted-foreground text-xs">
                  Bills are numbered in plain sequence. Set this to carry on
                  from the book you were already using — the next bill will be{" "}
                  <strong>{nextBillNo || initialNextBillNo}</strong>, then{" "}
                  {Number(nextBillNo || 0) + 1}, and so on.
                </p>
              </div>

              <div className="flex items-center justify-between gap-3">
                <p className="text-muted-foreground text-xs">
                  Currency is {CURRENCY} — set with NEXT_PUBLIC_CURRENCY in your
                  environment file.
                </p>
                <Button type="submit" disabled={busy || !name.trim()}>
                  {busy ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Live preview of where the identity shows up */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Sign-in screen</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center gap-2 rounded-lg border p-5 text-center">
                <ShopLogo shop={preview} size="lg" />
                <p className="text-lg font-semibold">
                  {preview.name || "Your shop"}
                </p>
                <p className="text-muted-foreground text-sm">
                  Sign in to open the counter
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bill header</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border p-4 text-center">
                <div className="flex items-center justify-center gap-2">
                  <ShopLogo shop={preview} size="sm" />
                  <span className="text-base font-bold">
                    {preview.name || "Your shop"}
                  </span>
                </div>
                {preview.address
                  ? preview.address.split("\n").map((line) => (
                      <p
                        key={line}
                        className="text-muted-foreground mt-0.5 text-xs"
                      >
                        {line}
                      </p>
                    ))
                  : null}
                {preview.phone ? (
                  <p className="text-muted-foreground text-xs">
                    {preview.phone}
                  </p>
                ) : null}
                <div className="text-muted-foreground mt-6 text-xs">
                  {preview.billFooter || "Thank you for choosing us."}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Store className="size-4" /> Header
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2 rounded-lg border p-3">
                <ShopLogo shop={preview} size="sm" />
                <span className="truncate font-semibold">
                  {preview.name || "Your shop"}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
