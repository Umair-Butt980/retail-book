import { route, ok, parseBody, notFound, HttpError } from "@/lib/api";
import { vendorPaymentSchema } from "@/lib/validators";
import { VendorPayment } from "@/models/VendorPayment";
import { Vendor } from "@/models/Vendor";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route<Ctx>(
  async ({ ctx, req }) => {
    const { id } = await ctx.params;
    const data = await parseBody(req, vendorPaymentSchema);

    const vendor = await Vendor.findById(data.vendor);
    if (!vendor) throw new HttpError(404, "Vendor not found");

    const payment = await VendorPayment.findByIdAndUpdate(
      id,
      { ...data, vendorName: vendor.name, date: data.date ?? new Date() },
      { returnDocument: "after" },
    );
    if (!payment) notFound("Payment");

    return ok({ payment });
  },
  { roles: ["admin", "employee"] },
);

export const DELETE = route<Ctx>(
  async ({ ctx }) => {
    const { id } = await ctx.params;
    const payment = await VendorPayment.findByIdAndDelete(id);
    if (!payment) notFound("Payment");
    return ok({ deleted: true });
  },
  { roles: ["admin", "employee"] },
);

export const dynamic = "force-dynamic";
