import { NextResponse, type NextRequest } from "next/server";
import { TOKEN_COOKIE, verifyToken } from "@/lib/auth";

/** Pages only the owner/admin may open. Employees get bounced to the POS. */
const ADMIN_ONLY = [
  "/dashboard",
  "/inventory",
  "/vendors",
  "/purchases",
  "/expenses",
  "/day-close",
  "/users",
  "/reports",
  "/settings",
];

/**
 * The sales *list* is the owner's, but a single bill is not — the counter has
 * to reach the one it just printed, and customers link through to their own.
 */
const ADMIN_ONLY_EXACT = ["/sales"];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(TOKEN_COOKIE)?.value;
  const user = token ? await verifyToken(token) : null;

  if (pathname === "/login") {
    if (user) return NextResponse.redirect(new URL(user.role === "admin" ? "/dashboard" : "/pos", req.url));
    return NextResponse.next();
  }

  if (!user) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (pathname === "/") {
    return NextResponse.redirect(new URL(user.role === "admin" ? "/dashboard" : "/pos", req.url));
  }

  if (user.role !== "admin") {
    const blocked =
      ADMIN_ONLY.some((p) => pathname === p || pathname.startsWith(`${p}/`)) ||
      ADMIN_ONLY_EXACT.includes(pathname);
    if (blocked) return NextResponse.redirect(new URL("/pos", req.url));
  }

  return NextResponse.next();
}

export const config = {
  // Everything except API routes (they guard themselves), static assets and files.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|ico|webp)$).*)"],
};
