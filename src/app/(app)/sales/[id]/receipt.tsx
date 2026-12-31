"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Download, Pencil, Plus, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useShop } from "@/components/shop-provider";
import { money, qty as formatQty, round2 } from "@/lib/format";
import { amountInWords } from "@/lib/amount-in-words";
import { downloadSalePdf } from "@/lib/pdf";
import type { Sale } from "@/types";

/** 19/12/2026 — the format the printed bill uses. */
function billDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

/**
 * Blank ruled rows so a short bill still fills the page. A full A5 sheet holds
 * around 30 rows at this size, so a long bill needs no padding at all.
 */
const MIN_ROWS = 12;

export function Receipt({ sale, canEdit }: { sale: Sale; canEdit: boolean }) {
  const shop = useShop();
  const autoPrint = useSearchParams().get("print") === "1";

  useEffect(() => {
    if (!autoPrint) return;
    // Let the bill paint before the browser's print dialog takes over.
    const timer = setTimeout(() => window.print(), 350);
    return () => clearTimeout(timer);
  }, [autoPrint]);

  const totalQty = round2(sale.items.reduce((sum, item) => sum + item.qty, 0));
  const blankRows = Math.max(MIN_ROWS - sale.items.length, 0);
  const addressLines = shop.address.split(/\r?\n/).filter(Boolean);

  return (
    <div className="mx-auto w-full max-w-[148mm] space-y-4 p-4 print:max-w-none print:p-0">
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
          <Button
            variant="outline"
            size="sm"
            onClick={() => downloadSalePdf(sale, shop)}
          >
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

      {/* The printable bill — A5 */}
      <div className="bill-sheet bg-white p-4 text-black shadow-sm print:p-0 print:shadow-none">
        <div className="text-center">
          <h1 className="text-lg font-bold tracking-tight uppercase">
            {shop.name}
          </h1>
        </div>

        <div className="mt-2 space-y-0.5 text-[11px]">
          <div className="flex justify-between gap-4">
            <span>
              <strong>Bill No :</strong> {sale.billNo}
            </span>
            <span>
              <strong>Date :</strong> {billDate(sale.date)}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="truncate">
              <strong>M/s :</strong> {sale.customerName || "—"}
              {sale.customerPhone ? ` (${sale.customerPhone})` : ""}
            </span>
            <span className="shrink-0">
              <strong>User :</strong> {sale.createdByName || "—"}
            </span>
          </div>
        </div>

        <table className="bill-table mt-1.5 w-full border-collapse text-[10px]">
          <thead>
            <tr>
              <th className="w-10">Sr.</th>
              <th className="w-20 text-left">Item Code</th>
              <th className="text-left">Item Description</th>
              <th className="w-14">Quantity</th>
              <th className="w-20">Rate</th>
              <th className="w-24">Amount</th>
            </tr>
          </thead>
          <tbody>
            {sale.items.map((item, index) => (
              <tr key={`${item.product}-${index}`}>
                <td className="text-center">{index + 1}</td>
                <td className="text-left uppercase">{item.sku || "—"}</td>
                <td className="text-left uppercase">{item.name}</td>
                <td className="text-right tabular-nums">
                  {formatQty(item.qty)}
                </td>
                <td className="text-right tabular-nums">
                  {money(item.price, false)}
                </td>
                <td className="text-right tabular-nums">
                  {money(item.amount, false)}
                </td>
              </tr>
            ))}
            {Array.from({ length: blankRows }).map((_, index) => (
              <tr key={`blank-${index}`} className="bill-blank">
                <td>&nbsp;</td>
                <td />
                <td />
                <td />
                <td />
                <td />
              </tr>
            ))}
          </tbody>
          <tfoot>
            {sale.discount > 0 ? (
              <>
                <tr>
                  <td colSpan={5} className="text-right font-medium">
                    Sub Total :
                  </td>
                  <td className="text-right tabular-nums">
                    {money(sale.subTotal, false)}
                  </td>
                </tr>
                <tr>
                  <td colSpan={5} className="text-right font-medium">
                    Discount :
                  </td>
                  <td className="text-right tabular-nums">
                    - {money(sale.discount, false)}
                  </td>
                </tr>
              </>
            ) : null}
            <tr className="bill-total">
              <td colSpan={3} className="text-right font-bold">
                Total :
              </td>
              <td className="text-right font-bold tabular-nums">
                {formatQty(totalQty)}
              </td>
              <td />
              <td className="text-right font-bold tabular-nums">
                {money(sale.total, false)}
              </td>
            </tr>
          </tfoot>
        </table>

        <p className="mt-1.5 text-[10px] leading-snug">
          <strong>Amount In Words:</strong> {amountInWords(sale.total)}
        </p>

        {sale.note ? (
          <p className="mt-1 text-[10px]">Note: {sale.note}</p>
        ) : null}

        <div className="mt-4 flex items-end justify-between gap-6 text-[10px]">
          <div className="leading-snug font-semibold">
            {addressLines.map((line) => (
              <p key={line}>{line}</p>
            ))}
            {shop.phone ? <p>{shop.phone}</p> : null}
          </div>
          <div className="flex shrink-0 gap-6 text-center">
            <div>
              <div className="h-4 w-24 border-b border-black" />
              <p className="mt-0.5">Checked By</p>
            </div>
            <div>
              <div className="h-4 w-28 border-b border-black" />
              <p className="mt-0.5">Receiver Signature</p>
            </div>
          </div>
        </div>

        {/* Closing line, set apart at the very bottom of the bill */}
        {shop.billFooter ? (
          <p className="mt-8 text-center text-[11px] font-medium">
            {shop.billFooter}
          </p>
        ) : null}
      </div>
    </div>
  );
}
