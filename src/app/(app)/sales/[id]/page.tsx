import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { Sale } from "@/models/Sale";
import type { Sale as SaleType } from "@/types";
import { Receipt } from "./receipt";

export const metadata: Metadata = { title: "Bill" };

export default async function SalePage({ params }: PageProps<"/sales/[id]">) {
  const { id } = await params;
  const user = await getSession();
  if (!user) redirect("/login");

  await connectDB();
  const sale = await Sale.findById(id).lean();
  if (!sale) notFound();

  // Staff can only reprint what they rang up themselves.
  if (user.role !== "admin" && String(sale.createdBy) !== user.id) redirect("/sales");

  const plain = JSON.parse(JSON.stringify(sale)) as SaleType;
  return (
    <Suspense>
      <Receipt sale={plain} canEdit={user.role === "admin"} />
    </Suspense>
  );
}
