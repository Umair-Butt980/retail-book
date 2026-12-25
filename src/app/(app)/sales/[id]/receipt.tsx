"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Download, Pencil, Plus, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ShopLogo, useShop } from "@/components/shop-provider";
import { formatDateTime, money, qty as formatQty } from "@/lib/format";
import { downloadSalePdf } from "@/lib/pdf";
import type { Sale } from "@/types";

export function Receipt({ sale, canEdit }: { sale: Sale; canEdit: boolean }) {
  const shop = useShop();
  const autoPrint = useSearchParams().get("print") === "1";

  useEffect(() => {
    if (!autoPrint) return;
    // Let the receipt paint before the browser's print dialog takes over.
    const timer = setTimeout(() => window.print(), 350);
    return () => clearTimeout(timer);
  }, [autoPrint]);

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4 p-4 sm:p-6 print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/sales">
            <ArrowLeft className="size-4" /> Back to sales
          </Link>
        </Button>
        <div className="flex flex-wrap gap-2">
          {canEdit ? (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/pos?edit=${sale._id}`}>
                <Pencil className="size-4" /> Edit
              </Link>
            </Button>
          ) : null}
          <Button variant="outline" size="sm" onClick={() => downloadSalePdf(sale, shop)}>
            <Download className="size-4" /> PDF
          </Button>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="size-4" /> Print
          </Button>
          <Button size="sm" asChild>
            <Link href="/pos">
              <Plus className="size-4" /> New bill
            </Link>
          </Button>
        </div>
      </div>

      {/* The printable bill. `watermark-sheet` paints the shop name behind it. */}
      <div className="bg-background watermark-sheet relative rounded-lg border p-6 print:rounded-none print:border-0 print:p-0">
        <span className="watermark" aria-hidden>
          {shop.name}
        </span>

        <div className="relative">
          <div className="flex flex-col items-center gap-2 text-center">
            <ShopLogo shop={shop} size="md" />
            <div>
              <h1 className="text-xl font-bold tracking-tight">{shop.name}</h1>
              {shop.address ? <p className="text-muted-foreground text-xs">{shop.address}</p> : null}
              {shop.phone ? <p className="text-muted-foreground text-xs">{shop.phone}</p> : null}
            </div>
          </div>

          <Separator className="my-4" />

          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <div>
              <p className="font-semibold">{sale.billNo}</p>
              <p className="text-muted-foreground text-xs">{formatDateTime(sale.date)}</p>
            </div>
            <div className="text-right text-xs">
              <p className="text-muted-foreground">Served by {sale.createdByName || "—"}</p>
              <p className="text-muted-foreground capitalize">Paid by {sale.paymentMethod}</p>
            </div>
          </div>

          {sale.customerName || sale.customerPhone ? (
            <p className="mt-2 text-sm">
              <span className="text-muted-foreground">Customer: </span>
              {[sale.customerName, sale.customerPhone].filter(Boolean).join(" · ")}
            </p>
          ) : null}

          <table className="mt-4 w-full text-sm">
            <thead>
              <tr className="border-b text-left">
                <th className="w-8 pb-2 font-semibold">#</th>
                <th className="pb-2 font-semibold">Item</th>
                <th className="pb-2 text-right font-semibold">Qty</th>
                <th className="pb-2 text-right font-semibold">Rate</th>
                <th className="pb-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              {sale.items.map((item, index) => (
                <tr key={`${item.product}-${index}`} className="border-b last:border-0">
                  <td className="text-muted-foreground py-2 tabular-nums">{index + 1}</td>
                  <td className="py-2 pr-2">{item.name}</td>
                  <td className="py-2 text-right tabular-nums">{formatQty(item.qty, item.unit)}</td>
                  <td className="py-2 text-right tabular-nums">{money(item.price, false)}</td>
                  <td className="py-2 text-right tabular-nums">{money(item.amount, false)}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-4 ml-auto max-w-[280px] space-y-1 text-sm">
            <div className="text-muted-foreground flex justify-between">
              <span>Subtotal</span>
              <span className="tabular-nums">{money(sale.subTotal)}</span>
            </div>
            {sale.discount ? (
              <div className="text-muted-foreground flex justify-between">
                <span>Discount</span>
                <span className="tabular-nums">- {money(sale.discount)}</span>
              </div>
            ) : null}
            <Separator className="my-1" />
            <div className="flex justify-between text-lg font-bold">
              <span>Total</span>
              <span className="tabular-nums">{money(sale.total)}</span>
            </div>
          </div>

          {sale.note ? <p className="text-muted-foreground mt-4 text-xs">Note: {sale.note}</p> : null}

          <p className="text-muted-foreground mt-8 text-center text-xs">
            {shop.billFooter || "Thank you for shopping with us."}
          </p>
        </div>
      </div>
    </div>
  );
}
