import { Schema, model, models, type Model } from "mongoose";
import { Sale } from "@/models/Sale";

type CounterDoc = { _id: string; seq: number };

const CounterSchema = new Schema<CounterDoc>({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

export const Counter = (models.Counter as Model<CounterDoc>) || model<CounterDoc>("Counter", CounterSchema);

/** Atomically bumps a named counter and returns the new value. */
export async function nextSeq(key: string) {
  const doc = await Counter.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
  ).lean();
  return doc!.seq;
}

/** The number the next bill will carry, without consuming it. */
export async function peekBillNo() {
  const doc = await Counter.findById("sale").lean();
  return (doc?.seq ?? 0) + 1;
}

/** Moves the sequence so the next bill carries `value`. */
export async function setNextBillNo(value: number) {
  await Counter.findByIdAndUpdate(
    "sale",
    { seq: Math.max(Math.trunc(value) - 1, 0) },
    { upsert: true, setDefaultsOnInsert: true },
  );
}

/**
 * Plain sequential bill numbers, so a shop can carry on from the book it was
 * already using. Skips any number already on a bill — which can happen after
 * the sequence is moved by hand in Shop settings.
 */
export async function nextBillNo() {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const billNo = String(await nextSeq("sale"));
    if (!(await Sale.exists({ billNo }))) return billNo;
  }
  throw new Error("Could not find a free bill number — check the next bill number in Shop settings");
}
