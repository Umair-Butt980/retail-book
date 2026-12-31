import { route, ok, parseBody, notFound } from "@/lib/api";
import { productUpdateSchema } from "@/lib/validators";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { Sale } from "@/models/Sale";
import { Purchase } from "@/models/Purchase";

type Ctx = { params: Promise<{ id: string }> };

export const GET = route<Ctx>(async ({ ctx }) => {
  const { id } = await ctx.params;
  const [product, movements] = await Promise.all([
    Product.findById(id).lean(),
    StockMovement.find({ product: id })
      .sort({ date: -1, _id: -1 })
      .limit(100)
      .lean(),
  ]);
  if (!product) notFound("Product");
  return ok({ product, movements });
});

export const PATCH = route<Ctx>(
  async ({ ctx, req, user }) => {
    const { id } = await ctx.params;
    const data = await parseBody(req, productUpdateSchema);

    const product = await Product.findById(id);
    if (!product) notFound("Product");

    // A direct stock edit is still a stock movement — log it.
    const stockChange =
      data.stock !== undefined ? data.stock - product.stock : 0;

    Object.assign(product, data);
    await product.save();

    if (stockChange !== 0) {
      await StockMovement.create({
        product: product._id,
        productName: product.name,
        change: stockChange,
        balanceAfter: product.stock,
        reason: "adjustment",
        note: "Edited from product form",
        createdBy: user.id,
        createdByName: user.name,
      });
    }

    return ok({ product });
  },
  { roles: ["admin"] },
);

export const DELETE = route<Ctx>(
  async ({ ctx }) => {
    const { id } = await ctx.params;
    const product = await Product.findById(id);
    if (!product) notFound("Product");

    const [usedInSale, usedInPurchase] = await Promise.all([
      Sale.exists({ "items.product": id }),
      Purchase.exists({ "items.product": id }),
    ]);

    // Keep history intact: anything already billed is archived, not removed.
    if (usedInSale || usedInPurchase) {
      product.active = false;
      await product.save();
      return ok({ archived: true, product });
    }

    await Promise.all([
      product.deleteOne(),
      StockMovement.deleteMany({ product: id }),
    ]);
    return ok({ deleted: true });
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
