import { Schema, model, models, type Model } from "mongoose";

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

/** Bill numbers look like INV-000123. */
export async function nextBillNo() {
  const seq = await nextSeq("sale");
  return `INV-${String(seq).padStart(6, "0")}`;
}
