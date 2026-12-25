/**
 * Creates the first admin login and, with --demo, a small set of sample
 * products, vendors, purchases, sales and expenses to look at.
 *
 *   npm run seed
 *   npm run seed -- --demo
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { User } from "../src/models/User";
import { Product } from "../src/models/Product";
import { Vendor } from "../src/models/Vendor";
import { Purchase } from "../src/models/Purchase";
import { Sale } from "../src/models/Sale";
import { Expense } from "../src/models/Expense";
import { VendorPayment } from "../src/models/VendorPayment";
import { StockMovement } from "../src/models/StockMovement";
import { Counter } from "../src/models/Counter";
import { Settings } from "../src/models/Settings";
import { round2 } from "../src/lib/format";

const demo = process.argv.includes("--demo");

const SAMPLE_PRODUCTS = [
  { name: "Basmati Rice 5kg", category: "Grocery", unit: "bag", costPrice: 1450, salePrice: 1690, stock: 24 },
  { name: "Cooking Oil 1L", category: "Grocery", unit: "btl", costPrice: 420, salePrice: 505, stock: 60 },
  { name: "Sugar 1kg", category: "Grocery", unit: "kg", costPrice: 135, salePrice: 160, stock: 80 },
  { name: "Tea Leaves 500g", category: "Grocery", unit: "pack", costPrice: 690, salePrice: 820, stock: 18 },
  { name: "Milk Pack 1L", category: "Dairy", unit: "pack", costPrice: 190, salePrice: 220, stock: 40 },
  { name: "Eggs (dozen)", category: "Dairy", unit: "dozen", costPrice: 290, salePrice: 340, stock: 15 },
  { name: "Washing Powder 1kg", category: "Household", unit: "pack", costPrice: 310, salePrice: 380, stock: 22 },
  { name: "Dish Soap 500ml", category: "Household", unit: "btl", costPrice: 165, salePrice: 210, stock: 30 },
  { name: "Biscuits Family Pack", category: "Snacks", unit: "pack", costPrice: 110, salePrice: 150, stock: 70 },
  { name: "Soft Drink 1.5L", category: "Beverages", unit: "btl", costPrice: 135, salePrice: 170, stock: 48 },
  { name: "Toothpaste 150g", category: "Personal Care", unit: "pcs", costPrice: 230, salePrice: 290, stock: 4 },
  { name: "Shampoo Sachet", category: "Personal Care", unit: "pcs", costPrice: 18, salePrice: 25, stock: 150 },
];

const SAMPLE_VENDORS = [
  { name: "Al-Noor Wholesale", phone: "0300-1234567", address: "Main Bazaar", openingBalance: 25000 },
  { name: "City Dairy Supply", phone: "0321-7654321", address: "Milk Market", openingBalance: 0 },
  { name: "Shaheen Traders", phone: "0333-9876543", address: "Grain Market", openingBalance: 12500 },
];

async function seedSettings() {
  const existing = await Settings.findById("shop");
  if (existing) {
    console.log(`• shop "${existing.name}" already set up — left untouched`);
    return;
  }
  const name = process.env.NEXT_PUBLIC_SHOP_NAME || "Retail Book";
  await Settings.create({
    _id: "shop",
    name,
    initials: "",
    phone: process.env.NEXT_PUBLIC_SHOP_PHONE || "",
    address: process.env.NEXT_PUBLIC_SHOP_ADDRESS || "",
  });
  console.log(`✓ shop created — "${name}" (change it in Shop settings)`);
}

async function seedAdmin() {
  const username = (process.env.SEED_ADMIN_USERNAME || "admin").toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || "admin123";
  const name = process.env.SEED_ADMIN_NAME || "Shop Owner";

  const existing = await User.findOne({ username });
  if (existing) {
    console.log(`• admin "${username}" already exists — left untouched`);
    return;
  }

  await User.create({ name, username, passwordHash: await bcrypt.hash(password, 10), role: "admin" });
  console.log(`✓ admin created — username: ${username} / password: ${password}`);
}

async function seedDemo() {
  const counts = await Promise.all([Product.countDocuments(), Vendor.countDocuments()]);
  if (counts[0] > 0 || counts[1] > 0) {
    console.log("• demo data skipped — the database already has products or vendors");
    return;
  }

  const owner = await User.findOne({ role: "admin" });
  const by = { createdBy: owner?._id, createdByName: owner?.name ?? "Seed" };

  await User.create({
    name: "Counter Staff",
    username: "staff",
    passwordHash: await bcrypt.hash("staff123", 10),
    role: "employee",
  });
  console.log("✓ employee created — username: staff / password: staff123");

  const products = await Product.insertMany(
    SAMPLE_PRODUCTS.map((p) => ({ ...p, lowStockAt: 5, active: true })),
  );
  const vendors = await Vendor.insertMany(SAMPLE_VENDORS);
  console.log(`✓ ${products.length} products and ${vendors.length} vendors added`);

  // One credit purchase per vendor, each supplying a different slice of the
  // range, with enough quantity that some is still unsold at the end.
  const supplyRuns = [
    { vendor: vendors[0], invoiceNo: "WS-1042", slice: [0, 4] as const, qty: 30, paidShare: 0.4, daysBack: 10 },
    { vendor: vendors[1], invoiceNo: "DS-308", slice: [4, 6] as const, qty: 40, paidShare: 1, daysBack: 8 },
    { vendor: vendors[2], invoiceNo: "ST-771", slice: [6, 10] as const, qty: 25, paidShare: 0.25, daysBack: 5 },
  ];

  for (const run of supplyRuns) {
    const items = products.slice(run.slice[0], run.slice[1]).map((p) => ({
      product: p._id,
      name: p.name,
      unit: p.unit,
      qty: run.qty,
      costPrice: p.costPrice,
      amount: round2(p.costPrice * run.qty),
    }));
    const total = round2(items.reduce((s, i) => s + i.amount, 0));

    const purchase = await Purchase.create({
      vendor: run.vendor._id,
      vendorName: run.vendor.name,
      invoiceNo: run.invoiceNo,
      date: daysAgo(run.daysBack),
      items,
      total,
      paidAmount: round2(total * run.paidShare),
      note: "Stock run",
      ...by,
    });

    for (const item of items) {
      const updated = await Product.findByIdAndUpdate(
        item.product,
        { $inc: { stock: item.qty } },
        { returnDocument: "after" },
      );
      await StockMovement.create({
        product: item.product,
        productName: item.name,
        change: item.qty,
        balanceAfter: updated?.stock ?? item.qty,
        reason: "purchase",
        refModel: "Purchase",
        refId: purchase._id,
        date: purchase.date,
        ...by,
      });
    }
  }

  await VendorPayment.create({
    vendor: vendors[0]._id,
    vendorName: vendors[0].name,
    date: daysAgo(2),
    amount: 15000,
    method: "cash",
    note: "Weekly payment",
    ...by,
  });

  // Track stock as the demo bills are written so the shop never oversells
  // itself — the shelf is the limit here exactly as it is in the app.
  const onHand = new Map<string, number>();
  for (const p of await Product.find().select("stock").lean()) {
    onHand.set(String(p._id), p.stock);
  }

  // Two weeks of bills so the dashboard charts have something to draw.
  let billSeq = 0;
  let skipped = 0;
  for (let d = 13; d >= 0; d--) {
    const billsToday = 3 + ((d * 7) % 4);
    for (let b = 0; b < billsToday; b++) {
      const picks = [products[(d + b) % products.length], products[(d + b + 3) % products.length]];
      const items = [];
      for (const [idx, p] of picks.entries()) {
        const key = String(p._id);
        const available = onHand.get(key) ?? 0;
        const qty = Math.min(1 + ((d + b + idx) % 3), available);
        if (qty <= 0) continue;
        onHand.set(key, round2(available - qty));
        items.push({
          product: p._id,
          name: p.name,
          unit: p.unit,
          qty,
          price: p.salePrice,
          costPrice: p.costPrice,
          amount: round2(p.salePrice * qty),
        });
      }
      if (items.length === 0) {
        skipped += 1;
        continue;
      }

      const subTotal = round2(items.reduce((s, i) => s + i.amount, 0));
      const discount = b === 0 ? 20 : 0;
      const total = round2(subTotal - discount);
      const cost = round2(items.reduce((s, i) => s + i.costPrice * i.qty, 0));

      billSeq += 1;
      const date = daysAgo(d);
      date.setHours(10 + (b % 9), (b * 13) % 60, 0, 0);

      await Sale.create({
        billNo: `INV-${String(billSeq).padStart(6, "0")}`,
        date,
        items,
        subTotal,
        discount,
        total,
        profit: round2(total - cost),
        paymentMethod: b % 5 === 0 ? "card" : "cash",
        ...by,
      });
      for (const item of items) {
        await Product.updateOne({ _id: item.product }, { $inc: { stock: -item.qty } });
      }
    }

    await Expense.create({
      date: daysAgo(d),
      category: d % 3 === 0 ? "Food & Tea" : d % 3 === 1 ? "Transport" : "Utilities",
      amount: 150 + ((d * 37) % 400),
      note: "Daily shop expense",
      ...by,
    });
  }
  await Counter.findByIdAndUpdate("sale", { seq: billSeq }, { upsert: true });
  console.log(
    `✓ ${billSeq} demo bills across 14 days, plus daily expenses` +
      (skipped ? ` (${skipped} skipped — those products had sold out)` : ""),
  );
}

function daysAgo(n: number) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}

async function main() {
  await connectDB();
  await seedSettings();
  await seedAdmin();
  if (demo) await seedDemo();
  await mongoose.disconnect();
  console.log("Done.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
