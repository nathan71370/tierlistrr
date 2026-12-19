// Sign-in through the OpenID Connect provider, when one is configured. The
// session lives in an encrypted cookie and the provider stays in charge of it
// (see oidc-app-auth). No database in here: the proxy imports this file.
import { createOidcAuth, openidProvider, type OidcAuth, type Provider } from "oidc-app-auth";
import { appUrl, oidc } from "./site";

function build(): { auth: OidcAuth; provider: Provider } | null {
  if (!oidc) return null;
  if (!appUrl) {
    throw new Error("[tierlistrr] OIDC sign-in needs APP_URL, the public address of the app (e.g. https://tierlistrr.example.com).");
  }
  const origin = new URL(appUrl).origin;
  const config = {
    issuer: oidc.issuer,
    clientId: oidc.clientId,
    clientSecret: oidc.clientSecret,
    appUrl: origin,
    redirectUri: `${origin}/auth/callback`,
    postLogoutRedirectUri: `${origin}/`,
    scopes: oidc.scopes.join(" "),
    groupsClaim: "groups",
    adminGroup: "admin",
    allowedGroups: null,
  };
  // One provider for both: its metadata is read once.
  const provider = openidProvider(config);
  return { auth: createOidcAuth({ config, provider, appName: "tierlistrr", errorPath: "/sign-in-error" }), provider };
}

const built = build();

export const oidcAuth = built?.auth ?? null;

/**
 * The provider's own account page (profile, sign-in methods), when it
 * announces one; undefined without a provider. Decides whether the page shows
 * the "My account" link to /auth/account. Answers null rather than keeping the
 * page waiting on a provider that is slow to give its metadata.
 */
export const providerAccountUrl = built
  ? (): Promise<string | null> =>
      Promise.race([
        Promise.resolve(built.provider.accountUrl?.() ?? null),
        new Promise<null>((resolve) => setTimeout(resolve, 2000, null)),
      ])
  : undefined;
