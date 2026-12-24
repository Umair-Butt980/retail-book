import type { Metadata } from "next";
import { DayCloseScreen } from "./day-close-screen";

export const metadata: Metadata = { title: "Day Close" };

export default function DayClosePage() {
  return <DayCloseScreen />;
}
