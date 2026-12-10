"use client";

import { createAuthClient } from "better-auth/react";
import { emailOTPClient, genericOAuthClient } from "better-auth/client/plugins";
import { AUTO_BACK_COOKIE, AUTO_TRIED_COOKIE } from "@/lib/oidc/flow";

export const authClient = createAuthClient({
  plugins: [emailOTPClient(), genericOAuthClient()],
});

export const { useSession, signOut } = authClient;

const here = () => window.location.pathname + window.location.search;

const setCookie = (name: string, value: string, maxAge: number) => {
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
};

export const hasCookie = (name: string) =>
  document.cookie.split("; ").some((entry) => entry.startsWith(`${name}=`));

/** Leave for the OIDC provider and come back to this very page. */
export async function signInWithProvider(): Promise<boolean> {
  setCookie(AUTO_BACK_COOKIE, "", 0);
  const { error } = await authClient.signIn.oauth2({ providerId: "oidc", callbackURL: here() });
  return !error;
}

/**
 * Same journey, but the provider may not show anything (`prompt=none`): the
 * visitor comes back signed in, or comes back anonymous. Tried once in a
 * while only, so a visitor the provider does not know is not bounced around.
 */
export async function trySilentSignIn(): Promise<void> {
  if (hasCookie(AUTO_TRIED_COOKIE)) return;
  setCookie(AUTO_TRIED_COOKIE, "1", 600);
  // Cookies refused by the browser: no way to remember the attempt, so no attempt.
  if (!hasCookie(AUTO_TRIED_COOKIE)) return;
  setCookie(AUTO_BACK_COOKIE, here(), 60);
  await authClient.signIn.oauth2({
    providerId: "oidc",
    callbackURL: here(),
    additionalData: { silent: true },
  });
}

/** After a sign-out the visitor asked for, do not sign them straight back in. */
export function holdSilentSignIn(): void {
  setCookie(AUTO_TRIED_COOKIE, "1", 600);
}
