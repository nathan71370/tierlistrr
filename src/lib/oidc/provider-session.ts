// A session opened through the OIDC provider lives only as long as the
// provider says so: once its access token has expired we ask for a new one,
// and a refusal (account disabled, access removed, signed out over there)
// ends the session here too. With short-lived access tokens, a decision taken
// at the provider reaches this app within minutes instead of at the end of a
// week-long local session.

export type ProviderAccount = {
  id: string;
  refreshToken: string | null;
  /** Milliseconds since the epoch; null when the provider gave no expiry. */
  accessTokenExpiresAt: number | null;
};

export type RefreshOutcome =
  | { kind: "tokens"; accessToken: string; refreshToken?: string; idToken?: string; expiresInSeconds: number }
  | { kind: "refused" }
  | { kind: "unreachable" };

export type StoredTokens = {
  accessToken: string;
  refreshToken: string;
  idToken: string | undefined;
  accessTokenExpiresAt: number;
};

export type ProviderSessionDeps = {
  loadAccount(userId: string): Promise<ProviderAccount | null>;
  saveTokens(accountId: string, tokens: StoredTokens): Promise<void>;
  /** Forget the provider's tokens: that provider session is over. */
  clearTokens(accountId: string): Promise<void>;
  /** The provider is the only way in: a session it never opened is not valid. */
  required: boolean;
  refresh(refreshToken: string): Promise<RefreshOutcome>;
  now(): number;
};

/** `unknown`: the provider could not be asked — not a reason to sign anyone out. */
export type ProviderSessionState = "ok" | "ended" | "unknown";

// One check at a time per person: a page load fires several requests, and
// they must not all spend the same refresh token. The account is read inside,
// so a request arriving just after a renewal sees the new tokens.
const inFlight = new Map<string, Promise<ProviderSessionState>>();

export function checkProviderSession(userId: string, deps: ProviderSessionDeps): Promise<ProviderSessionState> {
  const pending = inFlight.get(userId);
  if (pending) return pending;
  const check = run(userId, deps).finally(() => inFlight.delete(userId));
  inFlight.set(userId, check);
  return check;
}

async function run(userId: string, deps: ProviderSessionDeps): Promise<ProviderSessionState> {
  const account = await deps.loadAccount(userId);
  if (!account) return deps.required ? "ended" : "ok";
  if (account.accessTokenExpiresAt === null) return "ok";
  if (account.accessTokenExpiresAt > deps.now()) return "ok";

  const outcome: RefreshOutcome = account.refreshToken
    ? await deps.refresh(account.refreshToken)
    : { kind: "refused" };
  if (outcome.kind === "unreachable") return "unknown";
  if (outcome.kind === "refused") {
    // Without this, the dead tokens would end every later session of this
    // person, including one opened with an emailed code.
    await deps.clearTokens(account.id);
    return "ended";
  }
  await deps.saveTokens(account.id, {
    accessToken: outcome.accessToken,
    refreshToken: outcome.refreshToken ?? account.refreshToken!,
    idToken: outcome.idToken,
    accessTokenExpiresAt: deps.now() + outcome.expiresInSeconds * 1000,
  });
  return "ok";
}

type FetchFn = (url: string, init: RequestInit) => Promise<Response>;

/** RFC 6749 §2.3.1: credentials are form-encoded before the Basic encoding. */
const formEncode = (value: string) => encodeURIComponent(value);

export async function refreshWithProvider(
  client: { tokenEndpoint: string; clientId: string; clientSecret: string },
  refreshToken: string,
  fetchFn: FetchFn = fetch,
): Promise<RefreshOutcome> {
  try {
    const basic = Buffer.from(`${formEncode(client.clientId)}:${formEncode(client.clientSecret)}`).toString("base64");
    const response = await fetchFn(client.tokenEndpoint, {
      method: "POST",
      headers: {
        authorization: `Basic ${basic}`,
        "content-type": "application/x-www-form-urlencoded",
        accept: "application/json",
      },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }).toString(),
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    const body = (await response.json().catch(() => null)) as Record<string, unknown> | null;
    // Only an explicit refusal of the grant ends the session. A rejected
    // client, a rate limit or an outage say nothing about the person.
    if (response.status === 400 && body?.error === "invalid_grant") return { kind: "refused" };
    if (!response.ok || typeof body?.access_token !== "string") return { kind: "unreachable" };
    return {
      kind: "tokens",
      accessToken: body.access_token,
      refreshToken: typeof body.refresh_token === "string" ? body.refresh_token : undefined,
      idToken: typeof body.id_token === "string" ? body.id_token : undefined,
      expiresInSeconds: typeof body.expires_in === "number" && body.expires_in > 0 ? body.expires_in : 3600,
    };
  } catch {
    return { kind: "unreachable" };
  }
}
