"use client";

import { useEffect, useSyncExternalStore } from "react";
import { AUTO_TRIED_COOKIE } from "@/lib/oidc/flow";

export type SessionUser = { id: string; name: string; email: string };

type Snapshot = {
  /** `accountHref`: the provider's account page through /auth/account, when the session came from one that has it. */
  data: { user: SessionUser; accountHref: string | null } | null;
  /** No answer yet. */
  isPending: boolean;
  /** Asking again while an earlier answer is still shown. */
  isRefetching: boolean;
};

// The sign-in routes are not pages: a full navigation, not the router.
const leaveFor = (path: string) => {
  window.location.href = path;
};

let snapshot: Snapshot = { data: null, isPending: true, isRefetching: false };
const SERVER_SNAPSHOT: Snapshot = { data: null, isPending: true, isRefetching: false };
const listeners = new Set<() => void>();
let asked = false;
let inFlight: Promise<void> | null = null;

function publish(next: Snapshot) {
  snapshot = next;
  for (const listener of listeners) listener();
}

/** Ask the server who is signed in. */
export function refreshSession(): Promise<void> {
  if (inFlight) return inFlight;
  if (!snapshot.isPending) publish({ ...snapshot, isRefetching: true });
  inFlight = fetch("/api/auth/session", { cache: "no-store", credentials: "same-origin" })
    .then(async (response) => {
      if (!response.ok) throw new Error(String(response.status));
      const body = (await response.json()) as {
        user: SessionUser | null;
        refusal: string | null;
        accountHref?: string | null;
      };
      // Signed in at the provider, but no account here may be theirs: say why.
      if (body.refusal && window.location.pathname !== "/sign-in-error") {
        leaveFor("/api/auth/refused");
        return;
      }
      publish({
        data: body.user ? { user: body.user, accountHref: body.accountHref ?? null } : null,
        isPending: false,
        isRefetching: false,
      });
    })
    .catch(() => {
      // Unreachable: keep what was known rather than signing the page out.
      publish({ data: snapshot.data, isPending: false, isRefetching: false });
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSession(): Snapshot {
  const current = useSyncExternalStore(subscribe, () => snapshot, () => SERVER_SNAPSHOT);
  useEffect(() => {
    if (!asked) {
      asked = true;
      void refreshSession();
      // A session may have ended, or started in another tab, while this one was away.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") void refreshSession();
      });
    }
  }, []);
  return current;
}

type Failure = { status: number; code: string };

async function post(path: string, body?: unknown): Promise<{ error: Failure | null; data: Record<string, unknown> }> {
  try {
    const response = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body ?? {}),
    });
    const data = ((await response.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    if (response.ok) return { error: null, data };
    return { error: { status: response.status, code: typeof data.error === "string" ? data.error : "ERROR" }, data };
  } catch {
    return { error: { status: 0, code: "NETWORK" }, data: {} };
  }
}

export const sendSignInCode = (email: string) => post("/api/auth/email-code/send", { email });

export async function signInWithCode(email: string, code: string) {
  const result = await post("/api/auth/email-code/verify", { email, code });
  if (!result.error) await refreshSession();
  return result;
}

export async function updateName(name: string) {
  const result = await post("/api/auth/profile", { name });
  if (!result.error) await refreshSession();
  return result;
}

const here = () => window.location.pathname + window.location.search;

const setCookie = (name: string, value: string, maxAge: number) => {
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax`;
};

export const hasCookie = (name: string) =>
  document.cookie.split("; ").some((entry) => entry.startsWith(`${name}=`));

/** Leave for the OIDC provider and come back to this very page. */
export function signInWithProvider(): void {
  leaveFor(`/auth/login?next=${encodeURIComponent(here())}`);
}

/**
 * Same journey, but the provider may not show anything (`prompt=none`): the
 * visitor comes back signed in, or comes back anonymous. Tried once in a
 * while only, so a visitor the provider does not know is not bounced around.
 */
export function trySilentSignIn(): void {
  if (hasCookie(AUTO_TRIED_COOKIE)) return;
  setCookie(AUTO_TRIED_COOKIE, "1", 600);
  // Cookies refused by the browser: no way to remember the attempt, so no attempt.
  if (!hasCookie(AUTO_TRIED_COOKIE)) return;
  leaveFor(`/auth/login?silent=1&next=${encodeURIComponent(here())}`);
}

/** After a sign-out the visitor asked for, do not sign them straight back in. */
export function holdSilentSignIn(): void {
  setCookie(AUTO_TRIED_COOKIE, "1", 600);
}

/**
 * Ends the session. Someone who came through the OIDC provider signs out
 * there too (the page leaves for it), or the next visit would sign them
 * straight back in. Resolves to true when the page is leaving.
 */
export async function signOut(): Promise<boolean> {
  const { data } = await post("/api/auth/sign-out");
  holdSilentSignIn();
  if (data.viaProvider === true) {
    const form = document.createElement("form");
    form.method = "post";
    form.action = "/auth/logout";
    document.body.appendChild(form);
    form.submit();
    return true;
  }
  await refreshSession();
  return false;
}
