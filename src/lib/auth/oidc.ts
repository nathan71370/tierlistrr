// Sign-in through the OpenID Connect provider, when one is configured. The
// session lives in an encrypted cookie and the provider stays in charge of it
// (see oidc-app-auth). No database in here: the proxy imports this file.
import { createOidcAuth, type OidcAuth } from "oidc-app-auth";
import { appUrl, oidc } from "./site";

function build(): OidcAuth | null {
  if (!oidc) return null;
  if (!appUrl) {
    throw new Error("[tierlistrr] OIDC sign-in needs APP_URL, the public address of the app (e.g. https://tierlistrr.example.com).");
  }
  const origin = new URL(appUrl).origin;
  return createOidcAuth({
    config: {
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
    },
    appName: "tierlistrr",
    errorPath: "/sign-in-error",
  });
}

export const oidcAuth = build();
