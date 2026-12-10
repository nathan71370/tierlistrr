import { describe, expect, it, vi } from "vitest";
import {
  checkProviderSession,
  refreshWithProvider,
  type ProviderAccount,
  type RefreshOutcome,
} from "./provider-session";

const NOW = 1_800_000_000_000;

function setup(account: ProviderAccount | null, outcome?: RefreshOutcome) {
  const refresh = vi.fn(async () => outcome ?? ({ kind: "unreachable" } as RefreshOutcome));
  const saveTokens = vi.fn(async () => {});
  const clearTokens = vi.fn(async () => {});
  const check = (required = false) =>
    checkProviderSession(`u-${Math.random()}`, {
      loadAccount: async () => account,
      saveTokens,
      clearTokens,
      refresh,
      now: () => NOW,
      required,
    });
  return { check, refresh, saveTokens, clearTokens };
}

describe("checkProviderSession", () => {
  it("leaves alone a person who never signed in through the provider", async () => {
    const { check, refresh } = setup(null);
    expect(await check()).toBe("ok");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("ends a session opened another way when the provider is the only way in", async () => {
    const { check } = setup(null);
    expect(await check(true)).toBe("ended");
  });

  it("forgets the tokens of a refused session, so a later sign-in by emailed code is left alone", async () => {
    const { check, clearTokens } = setup(
      { id: "a1", refreshToken: "r1", accessTokenExpiresAt: NOW - 1 },
      { kind: "refused" },
    );
    await check();
    expect(clearTokens).toHaveBeenCalledWith("a1");
  });

  it("does not call the provider while the access token is still valid", async () => {
    const { check, refresh } = setup({ id: "a1", refreshToken: "r1", accessTokenExpiresAt: NOW + 60_000 });
    expect(await check()).toBe("ok");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("renews an expired access token and stores the rotated tokens", async () => {
    const { check, refresh, saveTokens } = setup(
      { id: "a1", refreshToken: "r1", accessTokenExpiresAt: NOW - 1 },
      { kind: "tokens", accessToken: "at2", refreshToken: "r2", idToken: "id2", expiresInSeconds: 300 },
    );
    expect(await check()).toBe("ok");
    expect(refresh).toHaveBeenCalledWith("r1");
    expect(saveTokens).toHaveBeenCalledWith("a1", {
      accessToken: "at2",
      refreshToken: "r2",
      idToken: "id2",
      accessTokenExpiresAt: NOW + 300_000,
    });
  });

  it("keeps the previous refresh token when the provider does not rotate it", async () => {
    const { check, saveTokens } = setup(
      { id: "a1", refreshToken: "r1", accessTokenExpiresAt: NOW - 1 },
      { kind: "tokens", accessToken: "at2", expiresInSeconds: 60 },
    );
    await check();
    expect(saveTokens).toHaveBeenCalledWith("a1", {
      accessToken: "at2",
      refreshToken: "r1",
      idToken: undefined,
      accessTokenExpiresAt: NOW + 60_000,
    });
  });

  it("reports a session the provider no longer accepts", async () => {
    const { check } = setup({ id: "a1", refreshToken: "r1", accessTokenExpiresAt: NOW - 1 }, { kind: "refused" });
    expect(await check()).toBe("ended");
  });

  it("ends a session whose token expired with nothing to renew it", async () => {
    const { check, refresh } = setup({ id: "a1", refreshToken: null, accessTokenExpiresAt: NOW - 1 });
    expect(await check()).toBe("ended");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("trusts a provider that gives no expiry", async () => {
    const { check } = setup({ id: "a1", refreshToken: null, accessTokenExpiresAt: null });
    expect(await check()).toBe("ok");
  });

  it("does not end the session when the provider cannot be reached", async () => {
    const { check, saveTokens } = setup({ id: "a1", refreshToken: "r1", accessTokenExpiresAt: NOW - 1 }, { kind: "unreachable" });
    expect(await check()).toBe("unknown");
    expect(saveTokens).not.toHaveBeenCalled();
  });

  it("asks the provider once when two requests arrive together", async () => {
    let release!: (o: RefreshOutcome) => void;
    const refresh = vi.fn(() => new Promise<RefreshOutcome>((resolve) => (release = resolve)));
    const deps = {
      loadAccount: async () => ({ id: "shared", refreshToken: "r1", accessTokenExpiresAt: NOW - 1 }),
      saveTokens: vi.fn(async () => {}),
      clearTokens: vi.fn(async () => {}),
      refresh,
      now: () => NOW,
      required: false,
    };
    const both = Promise.all([checkProviderSession("u1", deps), checkProviderSession("u1", deps)]);
    await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
    release({ kind: "tokens", accessToken: "at2", expiresInSeconds: 300 });
    expect(await both).toEqual(["ok", "ok"]);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});

describe("refreshWithProvider", () => {
  const client = { tokenEndpoint: "https://id.example.com/token", clientId: "tier list", clientSecret: "s:cret" };

  it("posts the refresh token with the client's credentials and reads the answer", async () => {
    const fetchFn = vi.fn(async (...args: [string, RequestInit]) =>
      Response.json({ access_token: "at2", refresh_token: "r2", id_token: "id2", expires_in: 300, sent: args.length }),
    );
    expect(await refreshWithProvider(client, "r1", fetchFn)).toEqual({
      kind: "tokens",
      accessToken: "at2",
      refreshToken: "r2",
      idToken: "id2",
      expiresInSeconds: 300,
    });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe("https://id.example.com/token");
    expect(init.method).toBe("POST");
    expect(init.redirect).toBe("error");
    expect(String(init.body)).toBe("grant_type=refresh_token&refresh_token=r1");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(new Headers(init.headers).get("authorization")).toBe(
      `Basic ${Buffer.from("tier%20list:s%3Acret").toString("base64")}`,
    );
  });

  it("reads a refusal of the grant as the end of the session", async () => {
    const fetchFn = async () => Response.json({ error: "invalid_grant" }, { status: 400 });
    expect(await refreshWithProvider(client, "r1", fetchFn)).toEqual({ kind: "refused" });
  });

  it.each([
    ["a server error", async () => new Response("oops", { status: 502 })],
    ["a rejected client", async () => Response.json({ error: "invalid_client" }, { status: 401 })],
    ["rate limiting", async () => Response.json({ error: "invalid_client" }, { status: 429 })],
    ["a network failure", async () => { throw new TypeError("fetch failed"); }],
    ["an answer without a token", async () => Response.json({ hello: "world" })],
  ])("treats %s as unknown, not as the end of the session", async (_name, fetchFn) => {
    expect(await refreshWithProvider(client, "r1", fetchFn)).toEqual({ kind: "unreachable" });
  });
});
