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

// A path of this site: one leading slash, and no control character (browsers
// drop tabs and line breaks, which would turn "/\t/host" into "//host").
const isLocalPath = (path: string) => /^\/(?![/\\])/.test(path) && !/[\u0000-\u001f\u007f]/.test(path);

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

/**
 * Why a new account may not be created, or null. An account is created under
 * an email address, and the emailed code later signs in whoever holds that
 * address: so the address must be proven (the emailed code proves it; an OIDC
 * provider must say `email_verified`), or someone could sit in an account
 * before its rightful owner arrives.
 */
export async function signUpRefusal(
  user: { email: string; emailVerified?: boolean },
  isEmailAllowed: (email: string) => Promise<boolean>,
): Promise<"EMAIL_NOT_VERIFIED" | "EMAIL_NOT_ALLOWED" | null> {
  if (user.emailVerified !== true) return "EMAIL_NOT_VERIFIED";
  if (!(await isEmailAllowed(user.email))) return "EMAIL_NOT_ALLOWED";
  return null;
}

/** A display name from whatever the provider gives; never required. */
export function profileName(profile: Record<string, unknown>): string {
  for (const key of ["name", "preferred_username", "nickname"]) {
    const value = profile[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return typeof profile.email === "string" ? profile.email.split("@")[0] : "";
}
