import { route, ok, notFound } from "@/lib/api";
import { Vendor } from "@/models/Vendor";
import { vendorGoodsFlow } from "@/lib/vendors";
import { Purchase } from "@/models/Purchase";
import { VendorPayment } from "@/models/VendorPayment";
import { round2 } from "@/lib/format";
import { endOfDay, startOfDay } from "@/lib/date";

type Ctx = { params: Promise<{ id: string }> };

export type LedgerEntry = {
  id: string;
  kind: "opening" | "purchase" | "payment";
  date: string;
  description: string;
  reference: string;
  /** Increases what the shop owes. */
  debit: number;
  /** Reduces what the shop owes. */
  credit: number;
  balance: number;
};

/** Running-balance statement for one vendor: purchases on credit vs payments made. */
export const GET = route<Ctx>(
  async ({ ctx, req }) => {
    const { id } = await ctx.params;
    const url = new URL(req.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");

    const vendor = await Vendor.findById(id).lean();
    if (!vendor) notFound("Vendor");

    const dateFilter: Record<string, Date> = {};
    if (from) dateFilter.$gte = startOfDay(from);
    if (to) dateFilter.$lte = endOfDay(to);
    const hasDateFilter = Object.keys(dateFilter).length > 0;

    const [purchases, payments] = await Promise.all([
      Purchase.find({ vendor: id, ...(hasDateFilter ? { date: dateFilter } : {}) })
        .sort({ date: 1, _id: 1 })
        .lean(),
      VendorPayment.find({ vendor: id, ...(hasDateFilter ? { date: dateFilter } : {}) })
        .sort({ date: 1, _id: 1 })
        .lean(),
    ]);

    const rows: Omit<LedgerEntry, "balance">[] = [];

    if (vendor.openingBalance) {
      rows.push({
        id: `opening-${id}`,
        kind: "opening",
        date: new Date(vendor.createdAt as unknown as string).toISOString(),
        description: "Opening balance",
        reference: "",
        debit: round2(vendor.openingBalance),
        credit: 0,
      });
    }

    for (const p of purchases) {
      const credit = round2(p.paidAmount);
      rows.push({
        id: String(p._id),
        kind: "purchase",
        date: new Date(p.date).toISOString(),
        description: `Goods purchased — ${p.items.length} item${p.items.length === 1 ? "" : "s"}`,
        reference: p.invoiceNo || "",
        debit: round2(p.total),
        credit,
      });
    }

    for (const p of payments) {
      rows.push({
        id: String(p._id),
        kind: "payment",
        date: new Date(p.date).toISOString(),
        description: `Payment made (${p.method})`,
        reference: p.reference || "",
        debit: 0,
        credit: round2(p.amount),
      });
    }

    rows.sort((a, b) => {
      if (a.kind === "opening") return -1;
      if (b.kind === "opening") return 1;
      return new Date(a.date).getTime() - new Date(b.date).getTime();
    });

    let balance = 0;
    const entries: LedgerEntry[] = rows.map((row) => {
      balance = round2(balance + row.debit - row.credit);
      return { ...row, balance };
    });

    const goods = (await vendorGoodsFlow([id], hasDateFilter ? dateFilter : undefined)).get(id)!;

    const summary = {
      purchased: round2(purchases.reduce((s, p) => s + p.total, 0)),
      paid: round2(
        purchases.reduce((s, p) => s + p.paidAmount, 0) + payments.reduce((s, p) => s + p.amount, 0),
      ),
      balance,
    };

    return ok({ vendor, entries, summary, goods });
  },
  { roles: ["admin", "employee"] },
);

export const dynamic = "force-dynamic";
