import bcrypt from "bcryptjs";
import { route, ok, parseBody } from "@/lib/api";
import { userCreateSchema } from "@/lib/validators";
import { User } from "@/models/User";

export const GET = route(
  async () => {
    // The owner's hidden account never appears in the shop's staff list.
    const users = await User.find({ hidden: { $ne: true } })
      .select("-passwordHash")
      .sort({ createdAt: 1 })
      .lean();
    return ok({ users });
  },
  { roles: ["admin"] },
);

export const POST = route(
  async ({ req }) => {
    const data = await parseBody(req, userCreateSchema);
    const user = await User.create({
      name: data.name,
      username: data.username,
      passwordHash: await bcrypt.hash(data.password, 10),
      role: data.role,
      active: data.active,
    });
    return ok({ user: { ...user.toObject(), passwordHash: undefined } }, 201);
  },
  { roles: ["admin"] },
);

export const dynamic = "force-dynamic";
