import { route, ok, parseBody, notFound, HttpError } from "@/lib/api";
import { stockAdjustSchema } from "@/lib/validators";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { round2 } from "@/lib/format";

type Ctx = { params: Promise<{ id: string }> };

/** Manual stock correction — damaged goods, recounts, shrinkage. */
export const POST = route<Ctx>(
  async ({ ctx, req, user }) => {
    const { id } = await ctx.params;
    const { change, note } = await parseBody(req, stockAdjustSchema);

    const product = await Product.findById(id);
    if (!product) notFound("Product");

    const next = round2(product.stock + change);
    if (next < 0) {
      throw new HttpError(
        422,
        `Stock cannot go below zero — "${product.name}" has only ${product.stock} ${product.unit} in hand`,
      );
    }

    product.stock = next;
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
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
