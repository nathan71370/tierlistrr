import { cache } from "react";
import { headers } from "next/headers";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { account, session as sessionTable } from "@/db/auth-schema";
import { auth, oidc } from "@/lib/auth";
import { getDiscovery } from "@/lib/oidc/discovery";
import { checkProviderSession, refreshWithProvider } from "@/lib/oidc/provider-session";

/** Forget what the provider gave for this account (its session there is over). */
export async function clearProviderTokens(accountId: string): Promise<void> {
  await db
    .update(account)
    .set({ accessToken: null, refreshToken: null, idToken: null, accessTokenExpiresAt: null, updatedAt: new Date() })
    .where(eq(account.id, accountId));
}

/**
 * The signed-in person, or null. Use this instead of `auth.api.getSession`:
 * for someone who came through the OIDC provider it also checks, once the
 * provider's access token has expired, that the provider still vouches for
 * them (see src/lib/oidc/provider-session.ts).
 */
export const getCurrentSession = cache(async () => {
  const current = await auth.api.getSession({ headers: await headers() });
  if (!current || !oidc) return current;
  const config = oidc;

  const state = await checkProviderSession(current.user.id, {
    now: () => Date.now(),
    required: config.only,
    clearTokens: (accountId) => clearProviderTokens(accountId),
    async loadAccount(userId) {
      const [row] = await db
        .select({
          id: account.id,
          refreshToken: account.refreshToken,
          accessTokenExpiresAt: account.accessTokenExpiresAt,
        })
        .from(account)
        .where(and(eq(account.userId, userId), eq(account.providerId, config.providerId)))
        .limit(1);
      if (!row) return null;
      return {
        id: row.id,
        refreshToken: row.refreshToken,
        accessTokenExpiresAt: row.accessTokenExpiresAt ? row.accessTokenExpiresAt.getTime() : null,
      };
    },
    async saveTokens(accountId, tokens) {
      await db
        .update(account)
        .set({
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
          ...(tokens.idToken ? { idToken: tokens.idToken } : {}),
          accessTokenExpiresAt: new Date(tokens.accessTokenExpiresAt),
          updatedAt: new Date(),
        })
        .where(eq(account.id, accountId));
    },
    async refresh(refreshToken) {
      const discovery = await getDiscovery(config);
      if (!discovery) return { kind: "unreachable" };
      return refreshWithProvider(
        { tokenEndpoint: discovery.tokenEndpoint, clientId: config.clientId, clientSecret: config.clientSecret },
        refreshToken,
      );
    },
  });

  if (state === "ok") return current;
  // The provider's tokens are kept per person, not per device, so its refusal
  // ends every session of that person here.
  if (state === "ended") await db.delete(sessionTable).where(eq(sessionTable.userId, current.user.id));
  // "unknown" (provider unreachable): anonymous for this request, session kept.
  return null;
});
