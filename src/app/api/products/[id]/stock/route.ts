import { route, ok, parseBody, notFound } from "@/lib/api";
import { stockAdjustSchema } from "@/lib/validators";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { round2 } from "@/lib/format";

type Ctx = { params: Promise<{ id: string }> };

/** Manual stock correction — damaged goods, recounts, shrinkage. */
export const POST = route<Ctx>(async ({ ctx, req, user }) => {
  const { id } = await ctx.params;
  const { change, note } = await parseBody(req, stockAdjustSchema);

  const product = await Product.findById(id);
  if (!product) notFound("Product");

  product.stock = round2(product.stock + change);
  await product.save();

  await StockMovement.create({
    product: product._id,
    productName: product.name,
    change,
    balanceAfter: product.stock,
    reason: "adjustment",
    note,
    createdBy: user.id,
    createdByName: user.name,
  });

  return ok({ product });
});

export const dynamic = "force-dynamic";
