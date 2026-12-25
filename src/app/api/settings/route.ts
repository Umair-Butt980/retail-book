import { route, ok, parseBody } from "@/lib/api";
import { settingsSchema } from "@/lib/validators";
import { Settings } from "@/models/Settings";
import { DEFAULT_SHOP, withInitials } from "@/lib/shop-config";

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
  return ok({ shop: withInitials(shop) });
});

export const PATCH = route(
  async ({ req }) => {
    const data = await parseBody(req, settingsSchema);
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
    });
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
