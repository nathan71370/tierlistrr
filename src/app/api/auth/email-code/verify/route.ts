import { cookies } from "next/headers";
import { checkCode, isEmail, rateLimiter } from "@/lib/auth/email-code";
import { clientIp, json, readJson, sessionCookieOptions } from "@/lib/auth/http";
import { oidc, sameOrigin } from "@/lib/auth/site";
import { codeStore, openSession, SESSION_MAX_AGE_S, userForProvenEmail } from "@/lib/auth/store";
import { normalizeEmail } from "@/lib/auth/users";
import { LOCAL_SESSION_COOKIE } from "@/lib/session";

export const runtime = "nodejs";

const perIp = rateLimiter(20, 10 * 60 * 1000);

export async function POST(request: Request) {
  if (oidc?.only) return json({ error: "NOT_FOUND" }, 404);
  if (!sameOrigin(request)) return json({ error: "FORBIDDEN" }, 403);

  const body = await readJson(request);
  const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  if (!isEmail(email) || !/^\d{6}$/.test(code)) return json({ error: "INVALID_CODE" }, 400);

  const now = Date.now();
  if (!perIp(clientIp(request), now)) return json({ error: "TOO_MANY_REQUESTS" }, 429);
  if (!(await checkCode(email, code, codeStore, now))) return json({ error: "INVALID_CODE" }, 400);

  // The allowlist may have changed since the code was sent.
  const user = await userForProvenEmail(email);
  if (!user) return json({ error: "EMAIL_NOT_ALLOWED" }, 403);

  const token = await openSession(user.id, request);
  (await cookies()).set(LOCAL_SESSION_COOKIE, token, sessionCookieOptions(SESSION_MAX_AGE_S));
  return json({ user });
}
