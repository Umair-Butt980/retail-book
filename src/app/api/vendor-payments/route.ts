import { route, ok, parseBody, HttpError } from "@/lib/api";
import { vendorPaymentSchema } from "@/lib/validators";
import { VendorPayment } from "@/models/VendorPayment";
import { Vendor } from "@/models/Vendor";
import { dateRange, pageLimit } from "@/lib/query";
import { round2 } from "@/lib/format";

export const GET = route(
  async ({ req }) => {
    const url = new URL(req.url);
    const vendor = url.searchParams.get("vendor");
    const limit = pageLimit(url.searchParams.get("limit"));
    const range = dateRange(url.searchParams.get("from"), url.searchParams.get("to"));

    const payments = await VendorPayment.find({
      ...(vendor ? { vendor } : {}),
      ...(range ? { date: range } : {}),
    })
      .sort({ date: -1, _id: -1 })
      .limit(limit)
      .lean();
    const total = round2(payments.reduce((sum, p) => sum + p.amount, 0));

    return ok({ payments, total });
  },
  { roles: ["admin", "employee"] },
);

export const POST = route(
  async ({ req, user }) => {
    const data = await parseBody(req, vendorPaymentSchema);
    const vendor = await Vendor.findById(data.vendor);
    if (!vendor) throw new HttpError(404, "Vendor not found");

    const payment = await VendorPayment.create({
      ...data,
      vendorName: vendor.name,
      date: data.date ?? new Date(),
      createdBy: user.id,
      createdByName: user.name,
    });

    return ok({ payment }, 201);
  },
  { roles: ["admin", "employee"] },
);

export const dynamic = "force-dynamic";
