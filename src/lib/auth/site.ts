// Where this app lives, as its visitors see it. No database in here: the
// proxy imports this file.
import { readOidcConfig } from "@/lib/oidc/config";

type Env = Record<string, string | undefined>;

const clean = (value: string | undefined) => value?.trim().replace(/\/+$/, "") || null;

/** Public origin of the app. `BETTER_AUTH_URL` is the name it had with better-auth. */
export function readAppUrl(env: Env): string | null {
  return clean(env.APP_URL) ?? clean(env.BETTER_AUTH_URL);
}

/** Other origins allowed to send sign-in requests (apex + www, several domains). */
export function readTrustedOrigins(env: Env): string[] {
  return (env.APP_TRUSTED_ORIGINS ?? env.BETTER_AUTH_TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

export const appUrl = readAppUrl(process.env);
export const trustedOrigins = readTrustedOrigins(process.env);

// Optional OpenID Connect sign-in (see README). Throws on a half-filled
// configuration: better not to start than to start without the expected door.
export const oidc = readOidcConfig(process.env);

/** Cookies are `Secure` (and `__Host-`) on https, and in production when the address is unknown. */
export const secureCookies = appUrl ? appUrl.startsWith("https://") : process.env.NODE_ENV === "production";

/**
 * A state-changing request must come from the app's own pages. Browsers send
 * `Origin` on every cross-site POST; a request without it (curl, a script) is
 * not a browser carrying someone's cookies.
 */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  if (appUrl && origin === new URL(appUrl).origin) return true;
  if (trustedOrigins.includes(origin)) return true;
  if (appUrl) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
