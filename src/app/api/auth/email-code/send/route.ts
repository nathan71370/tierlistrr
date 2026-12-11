import { isEmailAllowed } from "@/lib/access";
import { isEmail, issueCode, rateLimiter } from "@/lib/auth/email-code";
import { clientIp, json, readJson } from "@/lib/auth/http";
import { oidc, sameOrigin } from "@/lib/auth/site";
import { codeStore } from "@/lib/auth/store";
import { normalizeEmail } from "@/lib/auth/users";
import { sendOtpEmail } from "@/lib/email";

export const runtime = "nodejs";

const WINDOW = 10 * 60 * 1000;
const perEmail = rateLimiter(5, WINDOW);
const perIp = rateLimiter(40, WINDOW);

export async function POST(request: Request) {
  // With OIDC_ONLY the emailed code does not exist.
  if (oidc?.only) return json({ error: "NOT_FOUND" }, 404);
  if (!sameOrigin(request)) return json({ error: "FORBIDDEN" }, 403);

  const body = await readJson(request);
  const email = typeof body.email === "string" ? normalizeEmail(body.email) : "";
  if (!isEmail(email)) return json({ error: "INVALID_EMAIL" }, 400);

  const now = Date.now();
  if (!perIp(clientIp(request), now) || !perEmail(email, now)) return json({ error: "TOO_MANY_REQUESTS" }, 429);
  // No code is sent to an address that may not sign in.
  if (!(await isEmailAllowed(email))) return json({ error: "EMAIL_NOT_ALLOWED" }, 403);

  const code = await issueCode(email, codeStore, now);
  try {
    await sendOtpEmail(email, code);
  } catch (err) {
    console.error("[tierlistrr] the sign-in code could not be sent:", err);
    return json({ error: "SEND_FAILED" }, 502);
  }
  return json({ ok: true });
}
