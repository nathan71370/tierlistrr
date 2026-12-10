import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { emailOTP, genericOAuth } from "better-auth/plugins";
import { db } from "@/db";
import { sendOtpEmail } from "@/lib/email";
import { isEmailAllowed } from "@/lib/access";
import { readOidcConfig } from "@/lib/oidc/config";
import { profileName, signUpRefusal } from "@/lib/oidc/flow";

if (process.env.NODE_ENV === "production" && !process.env.BETTER_AUTH_SECRET) {
  console.warn(
    "[tierlistrr] BETTER_AUTH_SECRET is not set — set it in production!",
  );
}

// Extra trusted origins (CSRF). better-auth already trusts BETTER_AUTH_URL;
// add more here (e.g. apex + www, multiple domains) via a comma-separated list.
const extraTrustedOrigins = (process.env.BETTER_AUTH_TRUSTED_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// Optional OpenID Connect sign-in (see README). Throws on a half-filled
// configuration: better not to start than to start without the expected door.
export const oidc = readOidcConfig(process.env);

const emailCode = emailOTP({
  otpLength: 6,
  expiresIn: 600,
  async sendVerificationOTP({ email, otp }) {
    // Gate sign-in to the allowlist (if configured) — no code is sent
    // to addresses that aren't authorized.
    if (!(await isEmailAllowed(email))) {
      throw new APIError("FORBIDDEN", { message: "EMAIL_NOT_ALLOWED" });
    }
    await sendOtpEmail(email, otp);
  },
});

const oidcSignIn = oidc
  ? genericOAuth({
      config: [
        {
          providerId: oidc.providerId,
          discoveryUrl: oidc.discoveryUrl,
          issuer: oidc.issuer,
          clientId: oidc.clientId,
          clientSecret: oidc.clientSecret,
          scopes: oidc.scopes,
          pkce: true,
          // Same client authentication as our own refresh calls.
          authentication: "basic",
          // Not every provider sends `name`.
          mapProfileToUser: (profile) => ({ name: profileName(profile) }),
          // The provider owns the profile: a name changed there follows here.
          overrideUserInfo: true,
          // A silent attempt (OIDC_AUTO_SIGN_IN) must never show a page.
          authorizationUrlParams: (ctx): Record<string, string> =>
            ctx.body?.additionalData?.silent === true ? { prompt: "none" } : {},
        },
      ],
    })
  : null;

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET || "dev-insecure-secret-change-me",
  baseURL: process.env.BETTER_AUTH_URL || undefined,
  ...(extraTrustedOrigins.length
    ? { trustedOrigins: extraTrustedOrigins }
    : {}),
  database: drizzleAdapter(db, { provider: "sqlite" }),
  emailAndPassword: { enabled: false },
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const refusal = await signUpRefusal(user, isEmailAllowed);
          if (refusal) throw new APIError("FORBIDDEN", { message: refusal });
          return { data: user };
        },
      },
    },
  },
  // Where a failed provider sign-in lands (src/app/sign-in-error).
  onAPIError: { errorURL: "/sign-in-error" },
  plugins: [
    // With OIDC_ONLY the emailed code is not even registered server-side.
    ...(oidc?.only ? [] : [emailCode]),
    ...(oidcSignIn ? [oidcSignIn] : []),
  ],
});
