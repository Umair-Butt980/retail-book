import { route, ok, parseBody } from "@/lib/api";
import { productSchema } from "@/lib/validators";
import { Product } from "@/models/Product";
import { StockMovement } from "@/models/StockMovement";
import { pageLimit, searchRegex } from "@/lib/query";
import { archiveFilter, archiveStatus } from "@/lib/archive";

export const GET = route(async ({ req }) => {
  const url = new URL(req.url);
  const search = url.searchParams.get("search")?.trim();
  const category = url.searchParams.get("category")?.trim();
  const lowStock = url.searchParams.get("lowStock") === "1";
  // `includeInactive=1` is the old spelling of status=all.
  const status = url.searchParams.get("includeInactive") === "1"
    ? "all"
    : archiveStatus(url.searchParams.get("status"));
  const limit = pageLimit(url.searchParams.get("limit"), 200);

  const rx = search ? searchRegex(search) : null;

  const [products, categories] = await Promise.all([
    Product.find({
      ...archiveFilter(status),
      ...(category && category !== "all" ? { category } : {}),
      ...(lowStock ? { $expr: { $lte: ["$stock", "$lowStockAt"] } } : {}),
      ...(rx ? { $or: [{ name: rx }, { sku: rx }, { category: rx }] } : {}),
    })
      .sort({ name: 1 })
      .limit(limit)
      .lean(),
    Product.distinct("category"),
  ]);

  return ok({ products, categories: categories.filter(Boolean).sort() });
});

export const POST = route(async ({ req, user }) => {
  const data = await parseBody(req, productSchema);
  const product = await Product.create({ ...data, sku: data.sku || "" });

  if (data.stock !== 0) {
    await StockMovement.create({
      product: product._id,
      productName: product.name,
      change: data.stock,
      balanceAfter: data.stock,
      reason: "opening",
      note: "Opening stock",
      createdBy: user.id,
      createdByName: user.name,
    });
  }

  return ok({ product }, 201);
});

export const dynamic = "force-dynamic";
