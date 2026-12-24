import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { signToken, setSessionCookie } from "@/lib/auth";
import { loginSchema } from "@/lib/validators";
import { fail, handleError, ok, parseBody } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const { username, password } = await parseBody(req, loginSchema);
    await connectDB();

    const user = await User.findOne({ username });
    // Same message either way so the form never leaks which usernames exist.
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return fail(401, "Incorrect username or password");
    }
    if (!user.active) return fail(403, "This account has been disabled");

    const session = {
      id: String(user._id),
      name: user.name,
      username: user.username,
      role: user.role as "admin" | "employee",
    };
    await setSessionCookie(await signToken(session));
    return ok({ user: session });
  } catch (err) {
    return handleError(err);
  }
}

export const dynamic = "force-dynamic";
