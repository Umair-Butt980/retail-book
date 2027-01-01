import { route, ok, parseBody } from "@/lib/api";
import { customerSchema } from "@/lib/validators";
import { Customer, phoneSearchDigits } from "@/models/Customer";
import { customerTotals } from "@/lib/customers";
import { pageLimit, searchRegex } from "@/lib/query";
import { archiveFilter, archiveStatus } from "@/lib/archive";
import { round2 } from "@/lib/format";

export const GET = route(
  async ({ req }) => {
    const url = new URL(req.url);
    const search = url.searchParams.get("search")?.trim();
    // "credit" = has taken goods on credit; "cash" = always paid at the counter.
    const type = url.searchParams.get("type") ?? "all";
    const status =
      url.searchParams.get("includeInactive") === "1"
        ? "all"
        : archiveStatus(url.searchParams.get("status"));
    const rx = search ? searchRegex(search) : null;
    const limit = pageLimit(url.searchParams.get("limit"), 500);
    // Typing a number should find them however their phone was written down.
    const digits = phoneSearchDigits(search ?? "");

    const matches = [
      ...(rx ? [{ name: rx }, { phone: rx }] : []),
      ...(digits ? [{ phoneKey: new RegExp(digits) }] : []),
    ];

    const customers = await Customer.find({
      ...archiveFilter(status),
      ...(matches.length ? { $or: matches } : {}),
    })
      .sort({ name: 1 })
      .limit(limit)
      .lean();

    const totals = await customerTotals(
      new Map(customers.map((c) => [String(c._id), c.openingBalance])),
    );

    let rows = customers.map((c) => ({ ...c, ...totals.get(String(c._id))! }));

    if (type === "credit")
      rows = rows.filter((c) => c.creditBilled > 0 || c.balance > 0);
    if (type === "cash")
      rows = rows.filter((c) => c.creditBilled === 0 && c.balance === 0);
    if (type === "owing") rows = rows.filter((c) => c.balance > 0);

    const summary = {
      count: rows.length,
      billed: round2(rows.reduce((sum, c) => sum + c.totalBilled, 0)),
      onCredit: round2(rows.reduce((sum, c) => sum + c.creditBilled, 0)),
      received: round2(rows.reduce((sum, c) => sum + c.received, 0)),
      outstanding: round2(rows.reduce((sum, c) => sum + c.balance, 0)),
      owingCount: rows.filter((c) => c.balance > 0).length,
    };

    return ok({ customers: rows, summary });
  },
  { roles: ["admin", "employee"] },
);

export const POST = route(
  async ({ req }) => {
    const data = await parseBody(req, customerSchema);
    const customer = await Customer.create(data);
    return ok({ customer }, 201);
  },
  { roles: ["admin", "employee"] },
);

export const dynamic = "force-dynamic";
