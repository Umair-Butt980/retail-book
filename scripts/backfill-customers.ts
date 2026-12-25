/**
 * Creates customer records for bills written before the Customers tab existed,
 * and links each bill to the customer it belongs to. Safe to run repeatedly.
 *
 *   npm run backfill:customers
 *   MONGODB_URI="mongodb+srv://…" npm run backfill:customers
 */
import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { Sale } from "../src/models/Sale";
import { Customer, findOrCreateCustomer } from "../src/models/Customer";

async function main() {
  await connectDB();

  // Bills that name someone but aren't linked yet.
  const sales = await Sale.find({
    customer: null,
    $or: [{ customerName: { $nin: ["", null] } }, { customerPhone: { $nin: ["", null] } }],
  })
    .select("billNo customerName customerPhone")
    .lean();

  if (sales.length === 0) {
    console.log("• nothing to backfill — every named bill already has a customer");
  }

  let created = 0;
  let linked = 0;
  const before = await Customer.countDocuments();

  for (const sale of sales) {
    const customer = await findOrCreateCustomer(sale.customerName ?? "", sale.customerPhone ?? "");
    if (!customer) continue;
    await Sale.updateOne({ _id: sale._id }, { customer: customer._id });
    linked += 1;
  }

  created = (await Customer.countDocuments()) - before;
  console.log(`✓ ${linked} bill(s) linked, ${created} customer(s) created`);

  const walkIns = await Sale.countDocuments({ customer: null });
  console.log(`• ${walkIns} bill(s) left as walk-in (no name or phone recorded)`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
