/**
 * Writes the "how much was handed over" figure onto bills made before a bill
 * could be paid in part.
 *
 * Those bills were all-or-nothing: one marked "credit" was paid nothing, and
 * every other one was settled in full at the counter. The app already reads
 * them that way, so this changes no figure anywhere — it just makes the
 * record explicit, and stops the fallback being needed. Safe to run
 * repeatedly; bills that already carry the field are left alone.
 *
 *   npm run backfill:bills
 *   MONGODB_URI="mongodb+srv://…" npm run backfill:bills
 */
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { Sale } from "../src/models/Sale";

async function main() {
  await connectDB();

  const pending = await Sale.countDocuments({ paidAmount: { $exists: false } });
  if (!pending) {
    console.log("• every bill already records what was paid — nothing to do");
    await mongoose.disconnect();
    return;
  }

  // A bill marked "credit" was paid nothing; any other was paid in full. The
  // method on an unpaid bill is meaningless, so it becomes cash.
  const [credit, paid] = await Promise.all([
    Sale.updateMany(
      { paidAmount: { $exists: false }, paymentMethod: "credit" },
      { $set: { paidAmount: 0, previousBalance: 0, paymentMethod: "cash" } },
    ),
    // A pipeline, because the figure to write is another field on the bill.
    Sale.updateMany(
      { paidAmount: { $exists: false }, paymentMethod: { $ne: "credit" } },
      [{ $set: { paidAmount: "$total", previousBalance: 0 } }],
      { updatePipeline: true },
    ),
  ]);

  console.log(`✓ ${paid.modifiedCount} bill(s) marked paid in full`);
  console.log(`✓ ${credit.modifiedCount} bill(s) marked as wholly on credit`);

  const left = await Sale.countDocuments({ paidAmount: { $exists: false } });
  console.log(left ? `• ${left} bill(s) still without a figure` : "• all bills done");

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
