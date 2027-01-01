"use client";

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { money, formatDate, round2 } from "@/lib/format";
import { saleReceived } from "@/lib/sales";
import { dayLabel } from "@/lib/date";
import { amountInWords } from "@/lib/amount-in-words";
import type { ShopSettings } from "@/lib/shop-config";
import type { LedgerEntry, Sale, Statement, Vendor } from "@/types";

/** jsPDF records the last table's end position on the doc at runtime. */
function lastTableY(doc: jsPDF, fallback: number) {
  const withTable = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  return withTable.lastAutoTable?.finalY ?? fallback;
}

function header(
  doc: jsPDF,
  shop: ShopSettings,
  title: string,
  subtitle?: string,
) {
  // Initials badge, mirroring the logo in the app.
  doc.setFillColor(23, 23, 23);
  doc.roundedRect(14, 12, 12, 12, 2.5, 2.5, "F");
  doc.setTextColor(255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(shop.initials, 20, 19.4, { align: "center" });

  doc.setTextColor(0);
  doc.setFontSize(16);
  doc.text(shop.name, 30, 20);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  let y = 29;
  for (const line of [...shop.address.split(/\r?\n/), shop.phone].filter(
    Boolean,
  )) {
    doc.text(line.trim(), 14, y);
    y += 5;
  }

  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text(title, 14, y + 3);

  if (subtitle) {
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.text(subtitle, 14, y + 9);
    return y + 14;
  }
  return y + 8;
}

/**
 * Downloads the bill as A5, matching the printed layout: a ruled grid, the
 * total quantity alongside the total amount, and the amount spelled out.
 */
export function downloadSalePdf(sale: Sale, shop: ShopSettings) {
  const doc = new jsPDF({ unit: "mm", format: "a5" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const centre = pageWidth / 2;
  const margin = 10;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(shop.name.toUpperCase(), centre, 16, { align: "center" });

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  const date = new Date(sale.date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
  doc.text(`Bill No : ${sale.billNo}`, margin, 26);
  doc.text(`Date : ${date}`, pageWidth - margin, 26, { align: "right" });
  doc.text(
    `M/s : ${sale.customerName || "—"}${sale.customerPhone ? ` (${sale.customerPhone})` : ""}`,
    margin,
    31,
  );
  doc.text(`User : ${sale.createdByName || "—"}`, pageWidth - margin, 31, {
    align: "right",
  });

  let tableTop = 34;
  if (sale.customerAddress) {
    doc.text(`Address : ${sale.customerAddress}`, margin, 36);
    tableTop = 39;
  }

  const totalQty = sale.items.reduce((sum, item) => sum + item.qty, 0);
  const blankRows = Math.max(10 - sale.items.length, 0);

  const previousBalance = sale.previousBalance ?? 0;
  const grandTotal = round2(sale.total + previousBalance);
  const paid = saleReceived(sale);
  const balance = round2(grandTotal - paid);

  const body: (string | number)[][] = sale.items.map((item, index) => [
    index + 1,
    (item.sku || "—").toUpperCase(),
    item.name.toUpperCase(),
    item.qty,
    money(item.price, false),
    money(item.amount, false),
  ]);
  for (let i = 0; i < blankRows; i += 1) body.push(["", "", "", "", "", ""]);

  // Labels sit hard against the figures they belong to.
  const label = (text: string) => ({
    content: text,
    styles: { halign: "right" as const },
  });
  const foot: unknown[][] = [];
  if (sale.discount > 0) {
    foot.push([
      "",
      "",
      label("Sub Total :"),
      "",
      "",
      money(sale.subTotal, false),
    ]);
    foot.push([
      "",
      "",
      label("Discount :"),
      "",
      "",
      `- ${money(sale.discount, false)}`,
    ]);
  }
  foot.push(["", "", label("Total :"), totalQty, "", money(sale.total, false)]);
  if (previousBalance > 0) {
    foot.push(["", "", label("Previous Balance :"), "", "", money(previousBalance, false)]);
    foot.push(["", "", label("Grand Total :"), "", "", money(grandTotal, false)]);
  }
  foot.push(["", "", label("Received :"), "", "", money(paid, false)]);
  foot.push(["", "", label("Balance :"), "", "", money(balance, false)]);

  autoTable(doc, {
    startY: tableTop,
    margin: { left: margin, right: margin },
    head: [["Sr.", "Item Code", "Item Description", "Quantity", "Rate", "Amount"]],
    body,
    // autoTable accepts cell objects here; the array type is looser than its own.
    foot: foot as never,
    // A bill that runs to a second page is totalled once, at the very end.
    showFoot: "lastPage",
    theme: "grid",
    styles: {
      fontSize: 8,
      cellPadding: 1.2,
      lineColor: [0, 0, 0],
      lineWidth: 0.15,
      textColor: 0,
    },
    headStyles: {
      fillColor: [255, 255, 255],
      textColor: 0,
      fontStyle: "bold",
      halign: "center",
    },
    footStyles: { fillColor: [255, 255, 255], textColor: 0, fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 9, halign: "center" },
      1: { cellWidth: 20 },
      2: { cellWidth: "auto" },
      3: { cellWidth: 11, halign: "right" },
      4: { cellWidth: 16, halign: "right" },
      5: { cellWidth: 20, halign: "right" },
    },
  });

  let y = lastTableY(doc, tableTop) + 5;
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.text("Amount In Words:", margin, y);
  doc.setFont("helvetica", "normal");
  const words = doc.splitTextToSize(
    amountInWords(grandTotal),
    pageWidth - margin * 2 - 26,
  );
  doc.text(words, margin + 26, y);
  y += words.length * 4 + 6;

  doc.setFont("helvetica", "bold");
  for (const line of shop.address.split(/\r?\n/).filter(Boolean)) {
    doc.text(line, margin, y);
    y += 4;
  }
  if (shop.phone) {
    doc.text(shop.phone, margin, y);
    y += 4;
  }

  const pageHeight = doc.internal.pageSize.getHeight();
  // Leave room for the closing line below the signatures.
  const signY = Math.max(y + 2, pageHeight - 24);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.line(pageWidth - margin - 62, signY, pageWidth - margin - 36, signY);
  doc.line(pageWidth - margin - 30, signY, pageWidth - margin, signY);
  doc.text("Checked By", pageWidth - margin - 49, signY + 3.5, {
    align: "center",
  });
  doc.text("Receiver Signature", pageWidth - margin - 15, signY + 3.5, {
    align: "center",
  });

  if (shop.billFooter) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text(shop.billFooter, centre, signY + 14, { align: "center" });
  }

  doc.save(`${sale.billNo}.pdf`);
}

/** Downloads a vendor statement with the running balance. */
export function downloadVendorLedgerPdf(
  vendor: Vendor,
  entries: LedgerEntry[],
  balance: number,
  shop: ShopSettings,
) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const startY = header(
    doc,
    shop,
    `Vendor statement — ${vendor.name}`,
    vendor.phone || undefined,
  );

  autoTable(doc, {
    startY: startY + 4,
    head: [["Date", "Details", "Reference", "Purchased", "Paid", "Balance"]],
    body: entries.map((e) => [
      formatDate(e.date),
      e.description,
      e.reference || "—",
      e.debit ? money(e.debit, false) : "—",
      e.credit ? money(e.credit, false) : "—",
      money(e.balance, false),
    ]),
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [38, 38, 38] },
    columnStyles: {
      3: { halign: "right" },
      4: { halign: "right" },
      5: { halign: "right", fontStyle: "bold" },
    },
  });

  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(
    `Closing balance: ${money(balance)}`,
    14,
    lastTableY(doc, startY) + 10,
  );

  doc.save(`${vendor.name.replace(/\s+/g, "-").toLowerCase()}-statement.pdf`);
}

/** Downloads the profit & loss style statement for a date range. */
export function downloadStatementPdf(statement: Statement, shop: ShopSettings) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const range = `${formatDate(statement.from)} — ${formatDate(statement.to)}`;
  const startY = header(doc, shop, "Shop statement", range);
  const t = statement.totals;

  autoTable(doc, {
    startY: startY + 4,
    head: [["Summary", "Amount"]],
    body: [
      ["Sales billed", money(t.grossSales)],
      ["Discounts given", `- ${money(t.discount)}`],
      ["Net sales", money(t.salesTotal)],
      ["Cost of goods sold", `- ${money(statement.costOfGoods)}`],
      ["Gross profit", money(t.grossProfit)],
      ["Shop expenses", `- ${money(t.expenses)}`],
      ["Net profit", money(t.netProfit)],
      ["Goods purchased", money(t.purchases)],
      ["Paid to vendors", money(t.vendorPayments)],
      ["Received from customers", money(t.customerReceipts)],
      ["Bills issued", String(t.salesCount)],
    ],
    styles: { fontSize: 10, cellPadding: 2 },
    headStyles: { fillColor: [38, 38, 38] },
    columnStyles: { 1: { halign: "right" } },
  });

  let y = lastTableY(doc, startY);

  if (statement.expensesByCategory.length) {
    autoTable(doc, {
      startY: y + 6,
      head: [["Expenses by category", "Amount"]],
      body: statement.expensesByCategory.map((e) => [
        e.category,
        money(e.total),
      ]),
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [38, 38, 38] },
      columnStyles: { 1: { halign: "right" } },
    });
    y = lastTableY(doc, y);
  }

  if (statement.topProducts.length) {
    autoTable(doc, {
      startY: y + 6,
      head: [["Best sellers", "Qty", "Revenue", "Profit"]],
      body: statement.topProducts.map((p) => [
        p.name,
        String(p.qty),
        money(p.revenue),
        money(p.profit),
      ]),
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [38, 38, 38] },
      columnStyles: {
        1: { halign: "right" },
        2: { halign: "right" },
        3: { halign: "right" },
      },
    });
    y = lastTableY(doc, y);
  }

  autoTable(doc, {
    startY: y + 6,
    head: [["Day", "Sales", "Profit", "Expenses", "Net"]],
    body: statement.series.map((d) => [
      dayLabel(d.day),
      money(d.sales, false),
      money(d.profit, false),
      money(d.expenses, false),
      money(d.netProfit, false),
    ]),
    styles: { fontSize: 8, cellPadding: 1.5 },
    headStyles: { fillColor: [38, 38, 38] },
    columnStyles: {
      1: { halign: "right" },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
    },
  });

  doc.save(
    `statement-${statement.from.slice(0, 10)}-to-${statement.to.slice(0, 10)}.pdf`,
  );
}
