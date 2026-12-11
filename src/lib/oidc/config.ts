// Optional sign-in through any OpenID Connect provider (Authentik, Keycloak,
// Authelia, Pocket ID…), next to — or instead of — the emailed code.

export type OidcConfig = {
  /** Name under which the link to the provider is stored with an account. */
  providerId: "oidc";
  issuer: string;
  discoveryUrl: string;
  clientId: string;
  clientSecret: string;
  scopes: string[];
  /** Shown on the sign-in button. */
  name: string;
  /** Hide the emailed code: the provider is the only way in. */
  only: boolean;
  /** Sign visitors in without a click when the provider already knows them. */
  autoSignIn: boolean;
};

type Env = Record<string, string | undefined>;

const REQUIRED = ["OIDC_ISSUER", "OIDC_CLIENT_ID", "OIDC_CLIENT_SECRET"] as const;
const OPTIONAL = ["OIDC_SCOPES", "OIDC_PROVIDER_NAME", "OIDC_ONLY", "OIDC_AUTO_SIGN_IN"] as const;

const isOn = (value: string | undefined) => /^(1|true|yes|on)$/i.test(value?.trim() ?? "");

export function readOidcConfig(env: Env): OidcConfig | null {
  const set = (key: string) => Boolean(env[key]?.trim());
  if (![...REQUIRED, ...OPTIONAL].some(set)) return null;

  const missing = REQUIRED.filter((key) => !set(key));
  if (missing.length) {
    throw new Error(`[tierlistrr] OIDC sign-in is half configured — missing ${missing.join(", ")}.`);
  }

  // Kept exactly as typed: some providers (Authentik) have an issuer that ends
  // with a slash, and the discovery document must name the very same issuer.
  const issuer = env.OIDC_ISSUER!.trim();
  if (!/^https?:\/\/[^/]/.test(issuer)) {
    throw new Error("[tierlistrr] OIDC_ISSUER must be an http(s) URL, e.g. https://id.example.com");
  }

  return {
    providerId: "oidc",
    issuer,
    discoveryUrl: `${issuer.replace(/\/+$/, "")}/.well-known/openid-configuration`,
    clientId: env.OIDC_CLIENT_ID!.trim(),
    clientSecret: env.OIDC_CLIENT_SECRET!.trim(),
    scopes: (env.OIDC_SCOPES?.trim() || "openid profile email").split(/[\s,]+/),
    name: env.OIDC_PROVIDER_NAME?.trim() || "SSO",
    only: isOn(env.OIDC_ONLY),
    autoSignIn: isOn(env.OIDC_AUTO_SIGN_IN),
  };
}
