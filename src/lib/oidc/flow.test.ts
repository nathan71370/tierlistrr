import { describe, expect, it } from "vitest";
import { accountHrefFor, accountLink, signInErrorMessage, signUpRefusal } from "./flow";

describe("signInErrorMessage", () => {
  it("names the reasons it knows and stays generic for the rest", () => {
    expect(signInErrorMessage("access_denied")).toBe("denied");
    expect(signInErrorMessage("unable_to_create_user")).toBe("notAllowed");
    expect(signInErrorMessage("account_not_linked")).toBe("notLinked");
    expect(signInErrorMessage("email_not_found")).toBe("noEmail");
    expect(signInErrorMessage("provider_unreachable")).toBe("generic");
    expect(signInErrorMessage(undefined)).toBe("generic");
  });
});

describe("signUpRefusal", () => {
  const allowed = async () => true;

  it("lets in a verified address that is allowed", async () => {
    expect(await signUpRefusal({ email: "a@example.com", emailVerified: true }, allowed)).toBeNull();
  });

  it("refuses an address the provider does not vouch for: it could be someone else's", async () => {
    expect(await signUpRefusal({ email: "a@example.com", emailVerified: false }, allowed)).toBe("EMAIL_NOT_VERIFIED");
    expect(await signUpRefusal({ email: "a@example.com" }, allowed)).toBe("EMAIL_NOT_VERIFIED");
  });

  it("still applies the allowlist", async () => {
    expect(await signUpRefusal({ email: "a@example.com", emailVerified: true }, async () => false)).toBe(
      "EMAIL_NOT_ALLOWED",
    );
  });
});

describe("accountHrefFor", () => {
  const withPage = async () => "https://id.example.com/account";

  it("links to /auth/account for a session opened through a provider that has an account page", async () => {
    expect(await accountHrefFor("provider", withPage)).toBe("/auth/account");
  });

  it("has no link for an emailed-code session or a visitor", async () => {
    expect(await accountHrefFor("code", withPage)).toBeNull();
    expect(await accountHrefFor(null, withPage)).toBeNull();
  });

  it("has no link when the provider announces no account page, or cannot be asked", async () => {
    expect(await accountHrefFor("provider", async () => null)).toBeNull();
    expect(await accountHrefFor("provider", undefined)).toBeNull();
    expect(
      await accountHrefFor("provider", async () => {
        throw new Error("unreachable");
      }),
    ).toBeNull();
  });
});

describe("accountLink", () => {
  it("comes back to the page the person is on", () => {
    expect(accountLink("/auth/account", "/t/films?x=1")).toBe("/auth/account?next=%2Ft%2Ffilms%3Fx%3D1");
    expect(accountLink("/auth/account", "/")).toBe("/auth/account");
  });
});
