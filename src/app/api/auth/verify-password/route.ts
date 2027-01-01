import bcrypt from "bcryptjs";
import { route, ok, fail, parseBody } from "@/lib/api";
import { User } from "@/models/User";
import { z } from "zod";

const schema = z.object({ password: z.string().min(1, "Enter your password") });

/**
 * Checks the signed-in user's own password — nobody else's. Used to unlock the
 * new-password field, so a new one can't be typed without proving the old.
 */
export const POST = route(async ({ req, user }) => {
  const { password } = await parseBody(req, schema);

  const record = await User.findById(user.id);
  if (!record) return fail(401, "Not signed in");

  const matches = await bcrypt.compare(password, record.passwordHash);
  if (!matches) return fail(422, "That is not your current password");

  return ok({ verified: true });
});

export const dynamic = "force-dynamic";
