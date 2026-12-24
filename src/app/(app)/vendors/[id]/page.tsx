import type { Metadata } from "next";
import { VendorLedgerScreen } from "./vendor-ledger-screen";

export const metadata: Metadata = { title: "Vendor ledger" };

export default async function VendorLedgerPage({ params }: PageProps<"/vendors/[id]">) {
  const { id } = await params;
  return <VendorLedgerScreen vendorId={id} />;
}
