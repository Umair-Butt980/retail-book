import bcrypt from "bcryptjs";
import { route, ok, parseBody, notFound, HttpError } from "@/lib/api";
import { userUpdateSchema } from "@/lib/validators";
import { User } from "@/models/User";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Refuses to leave the shop without a working admin login. The owner's hidden
 * account doesn't count — the shop still needs an admin of its own.
 */
async function assertAnotherActiveAdminExists(excludeId: string) {
  const count = await User.countDocuments({
    role: "admin",
    active: true,
    hidden: { $ne: true },
    _id: { $ne: excludeId },
  });
  if (count === 0) throw new HttpError(422, "There must always be at least one active admin");
}

/** Hidden accounts are invisible to the staff screens, including by id. */
function assertVisible(user: { hidden?: boolean | null }) {
  if (user.hidden) throw new HttpError(404, "User not found");
}

export const PATCH = route<Ctx>(
  async ({ ctx, req, user: current }) => {
    const { id } = await ctx.params;
    const data = await parseBody(req, userUpdateSchema);

    const user = await User.findById(id);
    if (!user) notFound("User");
    assertVisible(user);

    const losingAdmin =
      (data.role && data.role !== "admin" && user.role === "admin") ||
      (data.active === false && user.role === "admin");
    if (losingAdmin) await assertAnotherActiveAdminExists(id);

    // Changing your own password means proving you know the present one.
    // An admin resetting someone else's cannot be expected to know it.
    if (data.password && id === current.id) {
      if (!data.currentPassword) {
        throw new HttpError(422, "Enter your current password to set a new one");
      }
      const matches = await bcrypt.compare(data.currentPassword, user.passwordHash);
      if (!matches) throw new HttpError(422, "Your current password is not correct");
    }

    if (data.name !== undefined) user.name = data.name;
    if (data.role !== undefined) user.role = data.role;
    if (data.active !== undefined) user.active = data.active;
    if (data.password) user.passwordHash = await bcrypt.hash(data.password, 10);
    await user.save();

    return ok({ user: { ...user.toObject(), passwordHash: undefined } });
  },
  { roles: ["admin"] },
);

export const DELETE = route<Ctx>(
  async ({ ctx, user: current }) => {
    const { id } = await ctx.params;
    if (id === current.id) throw new HttpError(422, "You cannot delete your own account");

    const user = await User.findById(id);
    if (!user) notFound("User");
    assertVisible(user);
    if (user.role === "admin") await assertAnotherActiveAdminExists(id);

    await user.deleteOne();
    return ok({ deleted: true });
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
