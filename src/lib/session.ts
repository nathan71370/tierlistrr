import { cache } from "react";
import { cookies } from "next/headers";
import { currentSession } from "oidc-app-auth/next";
import { oidcAuth } from "@/lib/auth/oidc";
import { oidc, secureCookies } from "@/lib/auth/site";
import { providerUsers, userOfSession } from "@/lib/auth/store";
import { resolveProviderUser, type AppUser, type Refusal } from "@/lib/auth/users";

/** Cookie of a session opened with an emailed code. */
export const LOCAL_SESSION_COOKIE = secureCookies ? "__Host-tl_session" : "tl_session";

export type SessionState = {
  user: AppUser | null;
  /** How the session was opened: decides how it is closed. */
  via: "provider" | "code" | null;
  /** Signed in at the provider, but no account here may be theirs. */
  refusal: Refusal | null;
};

const ANONYMOUS: SessionState = { user: null, via: null, refusal: null };

/**
 * Who is behind this request. A person who came through the OIDC provider is
 * matched to their account here (created or joined on the first visit); the
 * provider keeps deciding how long that session lasts (see oidc-app-auth).
 */
export const getSessionState = cache(async (): Promise<SessionState> => {
  if (oidcAuth) {
    const check = await currentSession(oidcAuth);
    if (check.status === "ok") {
      const resolved = await resolveProviderUser(check.user, providerUsers);
      if ("refusal" in resolved) return { user: null, via: null, refusal: resolved.refusal };
      return { user: resolved.user, via: "provider", refusal: null };
    }
  }
  // OIDC_ONLY: the provider is the only way in, an older emailed-code session is not one.
  if (oidc?.only) return ANONYMOUS;
  const token = (await cookies()).get(LOCAL_SESSION_COOKIE)?.value;
  if (!token) return ANONYMOUS;
  const user = await userOfSession(token);
  return user ? { user, via: "code", refusal: null } : ANONYMOUS;
});

/** The signed-in person, or null. */
export async function getCurrentSession(): Promise<{ user: AppUser } | null> {
  const { user } = await getSessionState();
  return user ? { user } : null;
}
