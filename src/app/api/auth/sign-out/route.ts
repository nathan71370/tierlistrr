import { cookies } from "next/headers";
import { json, sessionCookieOptions } from "@/lib/auth/http";
import { sameOrigin } from "@/lib/auth/site";
import { closeSession } from "@/lib/auth/store";
import { getSessionState, LOCAL_SESSION_COOKIE } from "@/lib/session";

export const runtime = "nodejs";

/**
 * Ends a session opened with an emailed code. One opened through the OIDC
 * provider is ended by POST /auth/logout, which signs out there too:
 * `viaProvider` tells the page to go on to it.
 */
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "FORBIDDEN" }, 403);
  const { via } = await getSessionState();
  const jar = await cookies();
  const token = jar.get(LOCAL_SESSION_COOKIE)?.value;
  if (token) {
    await closeSession(token);
    jar.set(LOCAL_SESSION_COOKIE, "", sessionCookieOptions(0));
  }
  return json({ ok: true, viaProvider: via === "provider" });
}
