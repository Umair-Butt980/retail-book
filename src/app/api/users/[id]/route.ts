import bcrypt from "bcryptjs";
import { route, ok, parseBody, notFound, HttpError } from "@/lib/api";
import { userUpdateSchema } from "@/lib/validators";
import { User } from "@/models/User";

type Ctx = { params: Promise<{ id: string }> };

/** Refuses to leave the shop without a working admin login. */
async function assertAnotherActiveAdminExists(excludeId: string) {
  const count = await User.countDocuments({ role: "admin", active: true, _id: { $ne: excludeId } });
  if (count === 0) throw new HttpError(422, "There must always be at least one active admin");
}

export const PATCH = route<Ctx>(
  async ({ ctx, req }) => {
    const { id } = await ctx.params;
    const data = await parseBody(req, userUpdateSchema);

    const user = await User.findById(id);
    if (!user) notFound("User");

    const losingAdmin =
      (data.role && data.role !== "admin" && user.role === "admin") ||
      (data.active === false && user.role === "admin");
    if (losingAdmin) await assertAnotherActiveAdminExists(id);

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
    if (user.role === "admin") await assertAnotherActiveAdminExists(id);

    await user.deleteOne();
    return ok({ deleted: true });
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
