import { route, ok, parseBody } from "@/lib/api";
import { settingsSchema } from "@/lib/validators";
import { Settings } from "@/models/Settings";
import { DEFAULT_SHOP, withInitials } from "@/lib/shop-config";
import { peekBillNo, setNextBillNo } from "@/models/Counter";
import { Sale } from "@/models/Sale";
import { HttpError } from "@/lib/api";

export const GET = route(async () => {
  const doc = await Settings.findById("shop").lean();
  const shop = doc
    ? {
        name: doc.name,
        initials: doc.initials,
        phone: doc.phone,
        address: doc.address,
        billFooter: doc.billFooter,
      }
    : DEFAULT_SHOP;
  return ok({ shop: withInitials(shop), nextBillNo: await peekBillNo() });
});

export const PATCH = route(
  async ({ req }) => {
    const { nextBillNo, ...data } = await parseBody(req, settingsSchema);

    if (nextBillNo !== undefined) {
      // Refuse a number that is already on a bill — billNo must stay unique.
      if (await Sale.exists({ billNo: String(nextBillNo) })) {
        throw new HttpError(422, `Bill number ${nextBillNo} has already been used`);
      }
      await setNextBillNo(nextBillNo);
    }

    const doc = await Settings.findByIdAndUpdate(
      "shop",
      { ...data, _id: "shop" },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
    ).lean();

    return ok({
      shop: withInitials({
        name: doc!.name,
        initials: doc!.initials,
        phone: doc!.phone,
        address: doc!.address,
        billFooter: doc!.billFooter,
      }),
      nextBillNo: await peekBillNo(),
    });
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
