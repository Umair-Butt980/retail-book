"use client";

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { money, formatDateTime, formatDate } from "@/lib/format";
import { dayLabel } from "@/lib/date";
import type { ShopSettings } from "@/lib/shop-config";
import type { LedgerEntry, Sale, Statement, Vendor } from "@/types";

/** jsPDF records the last table's end position on the doc at runtime. */
function lastTableY(doc: jsPDF, fallback: number) {
  const withTable = doc as jsPDF & { lastAutoTable?: { finalY: number } };
  return withTable.lastAutoTable?.finalY ?? fallback;
}

/** The shop name, large and faint, rotated behind the page contents. */
function watermark(doc: jsPDF, text: string) {
  const { width, height } = doc.internal.pageSize;
  doc.saveGraphicsState();
  // 8% opacity keeps it visible without fighting the figures on top.
  doc.setGState(new (doc as unknown as { GState: new (o: object) => unknown }).GState({ opacity: 0.08 }));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(Math.min(64, (width * 1.6) / Math.max(text.length, 6)) + 18);
  doc.setTextColor(0);
  doc.text(text, width / 2, height / 2, { align: "center", angle: 24 });
  doc.restoreGraphicsState();
  doc.setTextColor(0);
}

function header(doc: jsPDF, shop: ShopSettings, title: string, subtitle?: string) {
  watermark(doc, shop.name);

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
  for (const line of [shop.address, shop.phone].filter(Boolean)) {
    doc.text(line, 14, y);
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

/** Downloads a one-page invoice for a bill. */
export function downloadSalePdf(sale: Sale, shop: ShopSettings) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const startY = header(doc, shop, `Bill ${sale.billNo}`, formatDateTime(sale.date));
  const hasCustomer = Boolean(sale.customerName || sale.customerPhone);

  if (hasCustomer) {
    doc.setFontSize(9);
    doc.text(
      `Customer: ${[sale.customerName, sale.customerPhone].filter(Boolean).join(" · ")}`,
      14,
      startY + 4,
    );
  }

  autoTable(doc, {
    startY: startY + (hasCustomer ? 9 : 4),
    head: [["#", "Item", "Qty", "Rate", "Amount"]],
    body: sale.items.map((item, index) => [
      index + 1,
      item.name,
      `${item.qty} ${item.unit}`,
      money(item.price, false),
      money(item.amount, false),
    ]),
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [38, 38, 38] },
    // Let the watermark show through the table body.
    bodyStyles: { fillColor: undefined },
    columnStyles: {
      0: { cellWidth: 10 },
      2: { halign: "right" },
      3: { halign: "right" },
      4: { halign: "right" },
    },
  });

  const rows: [string, string][] = [
    ["Subtotal", money(sale.subTotal)],
    ...(sale.discount ? ([["Discount", `- ${money(sale.discount)}`]] as [string, string][]) : []),
    ["Total", money(sale.total)],
    ["Paid by", sale.paymentMethod.toUpperCase()],
  ];

  autoTable(doc, {
    startY: lastTableY(doc, startY) + 4,
    body: rows,
    theme: "plain",
    styles: { fontSize: 10 },
    columnStyles: { 0: { halign: "right", cellWidth: 140 }, 1: { halign: "right", fontStyle: "bold" } },
  });

  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text(shop.billFooter || "Thank you for shopping with us.", 105, 280, { align: "center" });
  doc.text(`Served by ${sale.createdByName || "—"}`, 105, 285, { align: "center" });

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
  const startY = header(doc, shop, `Vendor statement — ${vendor.name}`, vendor.phone || undefined);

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
  doc.text(`Closing balance: ${money(balance)}`, 14, lastTableY(doc, startY) + 10);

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
      ["Sales", money(t.salesTotal)],
      ["Discounts given", money(t.discount)],
      ["Cost of goods sold", money(statement.costOfGoods)],
      ["Gross profit", money(t.grossProfit)],
      ["Shop expenses", money(t.expenses)],
      ["Net profit", money(t.netProfit)],
      ["Goods purchased", money(t.purchases)],
      ["Paid to vendors", money(t.vendorPayments)],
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
      body: statement.expensesByCategory.map((e) => [e.category, money(e.total)]),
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
      body: statement.topProducts.map((p) => [p.name, String(p.qty), money(p.revenue), money(p.profit)]),
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [38, 38, 38] },
      columnStyles: { 1: { halign: "right" }, 2: { halign: "right" }, 3: { halign: "right" } },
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

  doc.save(`statement-${statement.from.slice(0, 10)}-to-${statement.to.slice(0, 10)}.pdf`);
}
