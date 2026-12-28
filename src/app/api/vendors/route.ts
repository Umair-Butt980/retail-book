import { route, ok, parseBody } from "@/lib/api";
import { vendorSchema } from "@/lib/validators";
import { Vendor } from "@/models/Vendor";
import { vendorGoodsFlow, vendorTotals } from "@/lib/vendors";
import { dateRange, searchRegex } from "@/lib/query";
import { archiveFilter, archiveStatus } from "@/lib/archive";
import { round2 } from "@/lib/format";

export const GET = route(
  async ({ req }) => {
    const url = new URL(req.url);
    const search = url.searchParams.get("search")?.trim();
    const status = url.searchParams.get("includeInactive") === "1"
      ? "all"
      : archiveStatus(url.searchParams.get("status"));
    const rx = search ? searchRegex(search) : null;
    const range = dateRange(url.searchParams.get("from"), url.searchParams.get("to"));

    const vendors = await Vendor.find({
      ...archiveFilter(status),
      ...(rx ? { $or: [{ name: rx }, { phone: rx }] } : {}),
    })
      .sort({ name: 1 })
      .lean();

    const ids = vendors.map((v) => String(v._id));
    const [balances, goods] = await Promise.all([
      vendorTotals(new Map(vendors.map((v) => [String(v._id), v.openingBalance]))),
      vendorGoodsFlow(ids, range),
    ]);

    const rows = vendors.map((v) => ({
      ...v,
      ...balances.get(String(v._id))!,
      goods: goods.get(String(v._id))!,
    }));

    const totals = {
      payable: round2(rows.reduce((sum, r) => sum + r.balance, 0)),
      purchased: round2(rows.reduce((sum, r) => sum + r.goods.purchased, 0)),
      sold: round2(rows.reduce((sum, r) => sum + r.goods.sold, 0)),
      remaining: round2(rows.reduce((sum, r) => sum + r.goods.remaining, 0)),
      revenue: round2(rows.reduce((sum, r) => sum + r.goods.revenue, 0)),
    };

    return ok({ vendors: rows, totals });
  },
  { roles: ["admin", "employee"] },
);

export const POST = route(
  async ({ req }) => {
    const data = await parseBody(req, vendorSchema);
    const vendor = await Vendor.create(data);
    return ok({ vendor }, 201);
  },
  { roles: ["admin", "employee"] },
);

export const dynamic = "force-dynamic";
