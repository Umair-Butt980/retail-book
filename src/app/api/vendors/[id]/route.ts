import { route, ok, parseBody, notFound } from "@/lib/api";
import { vendorUpdateSchema } from "@/lib/validators";
import { Vendor } from "@/models/Vendor";
import { Purchase } from "@/models/Purchase";
import { VendorPayment } from "@/models/VendorPayment";
import { vendorGoodsFlow, vendorTotals } from "@/lib/vendors";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(
  async ({ ctx }) => {
    const { id } = await ctx.params;
    const vendor = await Vendor.findById(id).lean();
    if (!vendor) notFound("Vendor");
    const [totals, goods] = await Promise.all([
      vendorTotals(new Map([[id, vendor.openingBalance]])),
      vendorGoodsFlow([id]),
    ]);
    return ok({ vendor: { ...vendor, ...totals.get(id)!, goods: goods.get(id)! } });
  },
  { roles: ["admin", "employee"] },
);

export const PATCH = route<Ctx>(
  async ({ ctx, req }) => {
    const { id } = await ctx.params;
    const data = await parseBody(req, vendorUpdateSchema);
    const vendor = await Vendor.findByIdAndUpdate(id, data, { returnDocument: "after" });
    if (!vendor) notFound("Vendor");
    // Keep the denormalised name on history rows in sync.
    if (data.name) {
      await Promise.all([
        Purchase.updateMany({ vendor: id }, { vendorName: data.name }),
        VendorPayment.updateMany({ vendor: id }, { vendorName: data.name }),
      ]);
    }
    return ok({ vendor });
  },
  { roles: ["admin", "employee"] },
);

export const DELETE = route<Ctx>(
  async ({ ctx }) => {
    const { id } = await ctx.params;
    const vendor = await Vendor.findById(id);
    if (!vendor) notFound("Vendor");

    const [hasPurchases, hasPayments] = await Promise.all([
      Purchase.exists({ vendor: id }),
      VendorPayment.exists({ vendor: id }),
    ]);

    // Ledger history must survive, so a used vendor is archived instead.
    if (hasPurchases || hasPayments) {
      vendor.active = false;
      await vendor.save();
      return ok({ archived: true, vendor });
    }

    await vendor.deleteOne();
    return ok({ deleted: true });
  },
  { roles: ["admin", "employee"] },
);

export const dynamic = "force-dynamic";
