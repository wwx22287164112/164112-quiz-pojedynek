// Guards the admin area (PLAN section 3): pages redirect to the login page, the API answers 401.
// Next.js 16 renamed middleware.ts to proxy.ts.
// Source: https://nextjs.org/docs/app/api-reference/file-conventions/proxy
import { NextResponse, type NextRequest } from "next/server";
import { unauthorized } from "@/lib/api/responses";
import { ADMIN_COOKIE, isAdminToken, NO_ADMIN_SESSION } from "@/lib/auth/session";

const PUBLIC_PATHS = ["/admin/logowanie", "/api/admin/login"];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (PUBLIC_PATHS.includes(pathname)) return NextResponse.next();

  if (await isAdminToken(request.cookies.get(ADMIN_COOKIE)?.value)) return NextResponse.next();

  if (pathname.startsWith("/api/")) return unauthorized(NO_ADMIN_SESSION);

  const loginUrl = new URL("/admin/logowanie", request.url);
  loginUrl.searchParams.set("next", pathname + search);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/admin/:path*", "/api/admin/:path*"],
};
