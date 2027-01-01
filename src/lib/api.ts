import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { connectDB } from "@/lib/db";
import { getSession, type Role, type SessionUser } from "@/lib/auth";

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(status: number, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

/**
 * Wraps a route handler: connects to Mongo, enforces the session/role, and
 * turns thrown errors into JSON responses.
 */
export function route<Ctx = unknown>(
  handler: (args: { user: SessionUser; req: Request; ctx: Ctx }) => Promise<Response>,
  opts: { roles?: Role[] } = {},
) {
  return async (req: Request, ctx: Ctx) => {
    try {
      const user = await getSession();
      if (!user) return fail(401, "Not signed in");
      if (opts.roles && !opts.roles.includes(user.role)) {
        return fail(403, "You do not have access to this action");
      }
      await connectDB();
      return await handler({ user, req, ctx });
    } catch (err) {
      return handleError(err);
    }
  };
}

export function handleError(err: unknown) {
  if (err instanceof ZodError) {
    const first = err.issues[0];
    return fail(422, first ? `${first.path.join(".") || "input"}: ${first.message}` : "Invalid input", {
      issues: err.issues,
    });
  }
  if (err instanceof HttpError) return fail(err.status, err.message);
  if (err && typeof err === "object" && "code" in err && (err as { code: unknown }).code === 11000) {
    return fail(409, "A record with that unique value already exists");
  }
  console.error("[api]", err);
  const message = err instanceof Error ? err.message : "Something went wrong";
  return fail(500, message);
}

export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
  return schema.parse(json);
}

export function notFound(what = "Record"): never {
  throw new HttpError(404, `${what} not found`);
}

export function badRequest(message: string): never {
  throw new HttpError(400, message);
}
