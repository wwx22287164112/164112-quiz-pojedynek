// POST /api/admin/login { password } -> sets the signed "admin" cookie (PLAN section 3).
import { createHash, timingSafeEqual } from "node:crypto";
import { jsonError, ok, readJson, validationError } from "@/lib/api/responses";
import { ADMIN_COOKIE, ADMIN_SESSION_VALUE, cookieOptions, sign } from "@/lib/auth/session";
import { adminLoginSchema } from "@/lib/validation/admin";

// Compares SHA-256 hashes so both buffers have equal length and the time does not leak the password.
function passwordMatches(given: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false; // no password configured: nobody can log in
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(given), hash(expected));
}

export async function POST(request: Request) {
  const parsed = adminLoginSchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);

  if (!passwordMatches(parsed.data.password)) return jsonError(401, "Nieprawidłowe hasło");

  const response = ok({ admin: true });
  response.cookies.set(ADMIN_COOKIE, await sign(ADMIN_SESSION_VALUE), cookieOptions);
  return response;
}
