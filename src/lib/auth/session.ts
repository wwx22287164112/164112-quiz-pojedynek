// Signed cookie values: "<value>.<HMAC-SHA256 signature>".
// Uses Web Crypto (crypto.subtle), so it works both in proxy.ts and in route handlers.
// Source: https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/sign#hmac

export const PLAYER_COOKIE = "player";
export const ADMIN_COOKIE = "admin";

const encoder = new TextEncoder();

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return secret;
}

async function hmac(value: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  // base64url, safe to put in a cookie
  return btoa(String.fromCharCode(...new Uint8Array(signature)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** Returns "<value>.<signature>". The value must not contain a dot. */
export async function sign(value: string): Promise<string> {
  return `${value}.${await hmac(value)}`;
}

/** Returns the original value if the signature is valid, otherwise null. */
export async function verify(signed: string | undefined | null): Promise<string | null> {
  if (!signed) return null;
  const dot = signed.lastIndexOf(".");
  if (dot <= 0) return null;
  const value = signed.slice(0, dot);
  const expected = await hmac(value);
  const given = signed.slice(dot + 1);
  // constant-time comparison
  if (expected.length !== given.length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0 ? value : null;
}

/** Shared cookie options from PLAN section 3: httpOnly, sameSite=lax. */
export const cookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
};

/** One year, for the player cookie. */
export const PLAYER_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Value stored (signed) in the admin cookie. */
export const ADMIN_SESSION_VALUE = "admin";

/** 401 message without an admin session (proxy.ts and admin route handlers). */
export const NO_ADMIN_SESSION = "Brak sesji admina";

/** True if the admin cookie carries a valid signature. Used by proxy.ts and isAdmin(). */
export async function isAdminToken(cookie: string | undefined | null): Promise<boolean> {
  return (await verify(cookie)) === ADMIN_SESSION_VALUE;
}
