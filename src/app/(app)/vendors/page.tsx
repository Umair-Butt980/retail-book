import type { Metadata } from "next";
import { VendorsScreen } from "./vendors-screen";

export const metadata: Metadata = { title: "Vendors" };

export default function VendorsPage() {
  return <VendorsScreen />;
}
