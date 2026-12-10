"use server";

import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { account } from "@/db/auth-schema";
import { isEmailAllowed } from "@/lib/access";
import { auth, oidc } from "@/lib/auth";
import { getDiscovery } from "@/lib/oidc/discovery";
import { endSessionUrl } from "@/lib/oidc/flow";
import { clearProviderTokens } from "@/lib/session";

// Lightweight check so the sign-in UI can reject a non-allowlisted email
// immediately. Real enforcement still lives in the auth server (OTP send +
// account-creation hook) — this is purely for UX.
export async function checkEmailAllowed(email: string): Promise<boolean> {
  return isEmailAllowed(email);
}

/**
 * Where to send someone who signs out after coming through the OIDC provider:
 * its own sign-out page, which brings them back here. Null for everyone else.
 * Call it BEFORE ending the local session.
 */
export async function providerSignOutUrl(): Promise<string | null> {
  if (!oidc) return null;
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const [row] = await db
    .select({ id: account.id, idToken: account.idToken, refreshToken: account.refreshToken })
    .from(account)
    .where(and(eq(account.userId, session.user.id), eq(account.providerId, oidc.providerId)))
    .limit(1);
  // No tokens: this session was not opened through the provider.
  if (!row || (!row.idToken && !row.refreshToken)) return null;
  // The provider session ends with this sign-out; its tokens must not be
  // checked again if the person comes back another way.
  await clearProviderTokens(row.id);
  const discovery = await getDiscovery(oidc);
  if (!discovery?.endSessionEndpoint) return null;

  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const proto = requestHeaders.get("x-forwarded-proto") ?? "https";
  const origin = process.env.BETTER_AUTH_URL?.replace(/\/+$/, "") || `${proto}://${host}`;
  return endSessionUrl(discovery.endSessionEndpoint, {
    idToken: row.idToken ?? undefined,
    clientId: oidc.clientId,
    returnTo: `${origin}/`,
  });
}
