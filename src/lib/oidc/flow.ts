// Small pure pieces of the OIDC sign-in and sign-out journeys.

export function endSessionUrl(
  endpoint: string,
  { idToken, clientId, returnTo }: { idToken?: string; clientId: string; returnTo: string },
): string {
  const url = new URL(endpoint);
  if (idToken) url.searchParams.set("id_token_hint", idToken);
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("post_logout_redirect_uri", returnTo);
  return url.toString();
}

/** Cookie holding the page a silent sign-in attempt started from. */
export const AUTO_BACK_COOKIE = "tl_auto_back";
/** Cookie saying a silent attempt was made recently: do not try again. */
export const AUTO_TRIED_COOKIE = "tl_auto_tried";

export type SignInErrorMessage = "generic" | "denied" | "notAllowed" | "notLinked" | "noEmail";

export type SignInErrorOutcome =
  | { kind: "back"; to: string }
  | { kind: "show"; message: SignInErrorMessage };

// What a provider answers to `prompt=none` when it would have had to show
// something: not signed in, or not allowed in.
const QUIET = new Set([
  "login_required",
  "interaction_required",
  "consent_required",
  "account_selection_required",
  "access_denied",
]);

const MESSAGES: Record<string, SignInErrorMessage> = {
  access_denied: "denied",
  unable_to_create_user: "notAllowed",
  signup_disabled: "notAllowed",
  account_not_linked: "notLinked",
  email_not_found: "noEmail",
};

const isLocalPath = (path: string) => /^\/(?![/\\])/.test(path);

/**
 * `silentFrom` is the page a silent attempt left from, if one is under way:
 * its failure is the normal case (the visitor simply stays anonymous).
 */
export function signInErrorOutcome(error: string | undefined, silentFrom: string | undefined): SignInErrorOutcome {
  if (error && silentFrom !== undefined && QUIET.has(error)) {
    return { kind: "back", to: isLocalPath(silentFrom) ? silentFrom : "/" };
  }
  return { kind: "show", message: (error && MESSAGES[error]) || "generic" };
}
