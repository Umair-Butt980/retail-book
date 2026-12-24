import { route, ok, parseBody } from "@/lib/api";
import { vendorSchema } from "@/lib/validators";
import { Vendor } from "@/models/Vendor";
import { vendorTotals } from "@/lib/vendors";
import { searchRegex } from "@/lib/query";
import { round2 } from "@/lib/format";

export const GET = route(
  async ({ req }) => {
    const url = new URL(req.url);
    const search = url.searchParams.get("search")?.trim();
    const includeInactive = url.searchParams.get("includeInactive") === "1";
    const rx = search ? searchRegex(search) : null;

    const vendors = await Vendor.find({
      ...(includeInactive ? {} : { active: true }),
      ...(rx ? { $or: [{ name: rx }, { phone: rx }] } : {}),
    })
      .sort({ name: 1 })
      .lean();
    const totals = await vendorTotals(new Map(vendors.map((v) => [String(v._id), v.openingBalance])));

    const rows = vendors.map((v) => ({ ...v, ...totals.get(String(v._id))! }));
    const payable = round2(rows.reduce((sum, r) => sum + r.balance, 0));

    return ok({ vendors: rows, totalPayable: payable });
  },
  { roles: ["admin"] },
);

export const POST = route(
  async ({ req }) => {
    const data = await parseBody(req, vendorSchema);
    const vendor = await Vendor.create(data);
    return ok({ vendor }, 201);
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
