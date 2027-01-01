/**
 * Fills in the digits-only phone key used to recognise returning customers,
 * for records created before that field existed. Safe to run repeatedly.
 *
 *   npm run backfill:phones
 *   MONGODB_URI="mongodb+srv://…" npm run backfill:phones
 */
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { Customer, phoneKeyOf } from "../src/models/Customer";

async function main() {
  await connectDB();

  const customers = await Customer.find().select("name phone phoneKey").lean();
  let updated = 0;

  for (const c of customers) {
    const key = phoneKeyOf(c.phone ?? "");
    if (key === (c.phoneKey ?? "")) continue;
    await Customer.updateOne({ _id: c._id }, { phoneKey: key });
    updated += 1;
  }
  console.log(`✓ ${updated} of ${customers.length} customer(s) updated`);

  // Two customers on one number would both match a lookup — worth knowing about.
  const dupes = await Customer.aggregate<{ _id: string; names: string[] }>([
    { $match: { phoneKey: { $nin: ["", null] } } },
    { $group: { _id: "$phoneKey", names: { $push: "$name" }, n: { $sum: 1 } } },
    { $match: { n: { $gt: 1 } } },
  ]);
  if (dupes.length) {
    console.log("\n• these numbers are shared, so a lookup returns the first match:");
    for (const d of dupes) console.log(`  ${d._id}: ${d.names.join(", ")}`);
  } else {
    console.log("• no shared phone numbers");
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
