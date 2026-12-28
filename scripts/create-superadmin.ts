/**
 * Creates (or updates) the owner's hidden super-admin account.
 *
 * It has full admin rights but never appears in the Staff screen, and the
 * staff endpoints refuse to touch it — so the shop's own admins can't see,
 * edit or delete it. There is deliberately no way to create one from the UI.
 *
 *   npm run superadmin
 *   MONGODB_URI="mongodb+srv://…" npm run superadmin
 *   SUPERADMIN_USERNAME=owner SUPERADMIN_PASSWORD='…' npm run superadmin
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { User } from "../src/models/User";

async function main() {
  const username = (process.env.SUPERADMIN_USERNAME || "superAdmin").toLowerCase();
  const password = process.env.SUPERADMIN_PASSWORD || "superAdmin(123)";
  const name = process.env.SUPERADMIN_NAME || "Super Admin";

  await connectDB();

  const existing = await User.findOne({ username });
  const passwordHash = await bcrypt.hash(password, 10);

  if (existing) {
    existing.set({ name, passwordHash, role: "admin", active: true, hidden: true });
    await existing.save();
    console.log(`✓ super admin "${username}" updated — password reset, still hidden`);
  } else {
    await User.create({ name, username, passwordHash, role: "admin", active: true, hidden: true });
    console.log(`✓ super admin created — username: ${username} / password: ${password}`);
  }

  const visible = await User.countDocuments({ hidden: { $ne: true } });
  console.log(`• the Staff screen will show ${visible} account(s); this one is not among them`);

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
