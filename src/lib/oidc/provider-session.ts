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
  refresh(refreshToken: string): Promise<RefreshOutcome>;
  now(): number;
};

/** `unknown`: the provider could not be asked — not a reason to sign anyone out. */
export type ProviderSessionState = "ok" | "ended" | "unknown";

// One renewal at a time per account: a page load fires several requests, and
// they must not all spend the same refresh token.
const inFlight = new Map<string, Promise<ProviderSessionState>>();

export async function checkProviderSession(
  userId: string,
  deps: ProviderSessionDeps,
): Promise<ProviderSessionState> {
  const account = await deps.loadAccount(userId);
  if (!account || account.accessTokenExpiresAt === null) return "ok";
  if (account.accessTokenExpiresAt > deps.now()) return "ok";
  const refreshToken = account.refreshToken;
  if (!refreshToken) return "ended";

  const pending = inFlight.get(account.id);
  if (pending) return pending;

  const renewal = (async (): Promise<ProviderSessionState> => {
    const outcome = await deps.refresh(refreshToken);
    if (outcome.kind === "refused") return "ended";
    if (outcome.kind === "unreachable") return "unknown";
    await deps.saveTokens(account.id, {
      accessToken: outcome.accessToken,
      refreshToken: outcome.refreshToken ?? refreshToken,
      idToken: outcome.idToken,
      accessTokenExpiresAt: deps.now() + outcome.expiresInSeconds * 1000,
    });
    return "ok";
  })().finally(() => inFlight.delete(account.id));

  inFlight.set(account.id, renewal);
  return renewal;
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
