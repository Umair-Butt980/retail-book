"use client";

import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { SHOP } from "@/lib/shop";
import { money, formatDateTime, formatDate } from "@/lib/format";
import { dayLabel } from "@/lib/date";
import type { LedgerEntry, Sale, Statement, Vendor } from "@/types";

function header(doc: jsPDF, title: string, subtitle?: string) {
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(SHOP.name, 14, 18);

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  let y = 24;
  for (const line of [SHOP.address, SHOP.phone].filter(Boolean)) {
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
export function downloadSalePdf(sale: Sale) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const startY = header(doc, `Bill ${sale.billNo}`, formatDateTime(sale.date));

  if (sale.customerName || sale.customerPhone) {
    doc.setFontSize(9);
    doc.text(`Customer: ${[sale.customerName, sale.customerPhone].filter(Boolean).join(" · ")}`, 14, startY + 4);
  }

  autoTable(doc, {
    startY: startY + (sale.customerName || sale.customerPhone ? 9 : 4),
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
    // @ts-expect-error autoTable attaches lastAutoTable to the doc at runtime
    startY: (doc.lastAutoTable?.finalY ?? startY) + 4,
    body: rows,
    theme: "plain",
    styles: { fontSize: 10 },
    columnStyles: { 0: { halign: "right", cellWidth: 140 }, 1: { halign: "right", fontStyle: "bold" } },
  });

  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text(`Served by ${sale.createdByName || "—"} · Thank you for shopping with us`, 14, 285);

  doc.save(`${sale.billNo}.pdf`);
}

/** Downloads a vendor statement with the running balance. */
export function downloadVendorLedgerPdf(vendor: Vendor, entries: LedgerEntry[], balance: number) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const startY = header(doc, `Vendor statement — ${vendor.name}`, vendor.phone || undefined);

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
  // @ts-expect-error autoTable attaches lastAutoTable to the doc at runtime
  doc.text(`Closing balance: ${money(balance)}`, 14, (doc.lastAutoTable?.finalY ?? startY) + 10);

  doc.save(`${vendor.name.replace(/\s+/g, "-").toLowerCase()}-statement.pdf`);
}

/** Downloads the profit & loss style statement for a date range. */
export function downloadStatementPdf(statement: Statement) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const range = `${formatDate(statement.from)} — ${formatDate(statement.to)}`;
  const startY = header(doc, "Shop statement", range);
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

  // @ts-expect-error autoTable attaches lastAutoTable to the doc at runtime
  let y: number = doc.lastAutoTable?.finalY ?? startY;

  if (statement.expensesByCategory.length) {
    autoTable(doc, {
      startY: y + 6,
      head: [["Expenses by category", "Amount"]],
      body: statement.expensesByCategory.map((e) => [e.category, money(e.total)]),
      styles: { fontSize: 9, cellPadding: 2 },
      headStyles: { fillColor: [38, 38, 38] },
      columnStyles: { 1: { halign: "right" } },
    });
    // @ts-expect-error autoTable attaches lastAutoTable to the doc at runtime
    y = doc.lastAutoTable?.finalY ?? y;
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
    // @ts-expect-error autoTable attaches lastAutoTable to the doc at runtime
    y = doc.lastAutoTable?.finalY ?? y;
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
