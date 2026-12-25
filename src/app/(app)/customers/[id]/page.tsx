import type { Metadata } from "next";
import { CustomerStatementScreen } from "./customer-statement-screen";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params }: PageProps<"/customers/[id]">) {
  const { id } = await params;
  return <CustomerStatementScreen customerId={id} />;
}
