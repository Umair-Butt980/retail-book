import { route, ok } from "@/lib/api";
import { nextBillNo } from "@/models/Counter";

/**
 * Takes the next bill number off the sequence and hands it to one counter.
 * Called when a new bill is opened, so two tills can never be writing the
 * same number at the same time.
 */
export const POST = route(async () => {
  return ok({ billNo: await nextBillNo() });
});

export const dynamic = "force-dynamic";
