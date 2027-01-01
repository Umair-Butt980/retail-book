import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { Sale } from "@/models/Sale";
import { Product } from "@/models/Product";
import { round2 } from "@/lib/format";
import { saleReceived } from "@/lib/sales";
import { PosScreen, type EditableBill } from "./pos-screen";

export const metadata: Metadata = { title: "New Bill" };

/**
 * Loads a bill for editing. The quantities on the bill are already out of
 * stock, so each line's ceiling is "what's on the shelf plus what this bill
 * took".
 */
async function loadBillForEdit(id: string): Promise<EditableBill | null> {
  await connectDB();
  const sale = await Sale.findById(id).lean();
  if (!sale) return null;

  const products = await Product.find({ _id: { $in: sale.items.map((i) => i.product) } })
    .select("stock minPrice")
    .lean();
  const byId = new Map(products.map((p) => [String(p._id), p]));

  return {
    id: String(sale._id),
    billNo: sale.billNo,
    discount: sale.discount,
    paymentMethod:
      sale.paymentMethod === "credit"
        ? "cash"
        : (sale.paymentMethod as EditableBill["paymentMethod"]),
    paidAmount: saleReceived(sale),
    previousBalance: sale.previousBalance ?? 0,
    customerName: sale.customerName,
    customerPhone: sale.customerPhone,
    customerAddress: sale.customerAddress ?? "",
    items: sale.items.map((item) => {
      const product = byId.get(String(item.product));
      return {
        productId: String(item.product),
        name: item.name,
        unit: item.unit,
        price: item.price,
        qty: item.qty,
        available: round2((product?.stock ?? 0) + item.qty),
        minPrice: product?.minPrice ?? 0,
      };
    }),
  };
}

export default async function PosPage({ searchParams }: PageProps<"/pos">) {
  const { edit } = await searchParams;
  const editId = typeof edit === "string" ? edit : null;

  const user = await getSession();
  const isAdmin = user?.role === "admin";

  if (!editId) return <PosScreen editBill={null} isAdmin={isAdmin} />;

  // Only the owner may rewrite a bill that has already been issued.
  if (!isAdmin) redirect("/pos");

  const bill = await loadBillForEdit(editId);
  if (!bill) redirect("/sales");

  return <PosScreen editBill={bill} isAdmin={isAdmin} />;
}
