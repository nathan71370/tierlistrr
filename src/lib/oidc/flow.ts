// Small pure pieces of the OIDC sign-in journey.

/** Cookie saying a silent attempt was made recently: do not try again. */
export const AUTO_TRIED_COOKIE = "tl_auto_tried";

export type SignInErrorMessage = "generic" | "denied" | "notAllowed" | "notLinked" | "noEmail";

const MESSAGES: Record<string, SignInErrorMessage> = {
  access_denied: "denied",
  not_in_allowed_groups: "denied",
  unable_to_create_user: "notAllowed",
  account_not_linked: "notLinked",
  email_not_found: "noEmail",
};

/** The message for an error code brought back to /sign-in-error. */
export const signInErrorMessage = (error: string | undefined): SignInErrorMessage => (error && MESSAGES[error]) || "generic";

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
