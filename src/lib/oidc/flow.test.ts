import { describe, expect, it } from "vitest";
import { endSessionUrl, profileName, signInErrorOutcome, signUpRefusal } from "./flow";

describe("endSessionUrl", () => {
  it("sends the person to the provider's sign-out with a way back", () => {
    const url = new URL(
      endSessionUrl("https://id.example.com/logout?x=1", {
        idToken: "aaa.bbb.ccc",
        clientId: "tierlistrr",
        returnTo: "https://tiers.example.com/",
      }),
    );
    expect(url.origin + url.pathname).toBe("https://id.example.com/logout");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      x: "1",
      id_token_hint: "aaa.bbb.ccc",
      client_id: "tierlistrr",
      post_logout_redirect_uri: "https://tiers.example.com/",
    });
  });

  it("works without an ID token", () => {
    const url = new URL(endSessionUrl("https://id.example.com/logout", { clientId: "c", returnTo: "https://a.example/" }));
    expect(url.searchParams.has("id_token_hint")).toBe(false);
  });
});

describe("signInErrorOutcome", () => {
  it.each(["login_required", "interaction_required", "consent_required", "account_selection_required", "access_denied"])(
    "goes quietly back to the page when a silent attempt answers %s",
    (error) => {
      expect(signInErrorOutcome(error, "/t/cheeses?x=1")).toEqual({ kind: "back", to: "/t/cheeses?x=1" });
    },
  );

  it("shows a refusal that follows a click", () => {
    expect(signInErrorOutcome("access_denied", undefined)).toEqual({ kind: "show", message: "denied" });
  });

  it("shows other failures even during a silent attempt", () => {
    expect(signInErrorOutcome("issuer_mismatch", "/")).toEqual({ kind: "show", message: "generic" });
  });

  it("never follows a way back that leaves the site", () => {
    expect(signInErrorOutcome("login_required", "//evil.example")).toEqual({ kind: "back", to: "/" });
    expect(signInErrorOutcome("login_required", "https://evil.example")).toEqual({ kind: "back", to: "/" });
    expect(signInErrorOutcome("login_required", "/\\evil.example")).toEqual({ kind: "back", to: "/" });
    expect(signInErrorOutcome("login_required", "/\t/evil.example")).toEqual({ kind: "back", to: "/" });
    expect(signInErrorOutcome("login_required", "/%2Fevil.example%")).toEqual({ kind: "back", to: "/%2Fevil.example%" });
  });

  it("names the usual reasons", () => {
    expect(signInErrorOutcome("unable_to_create_user", undefined)).toEqual({ kind: "show", message: "notAllowed" });
    expect(signInErrorOutcome("signup_disabled", undefined)).toEqual({ kind: "show", message: "notAllowed" });
    expect(signInErrorOutcome("account_not_linked", undefined)).toEqual({ kind: "show", message: "notLinked" });
    expect(signInErrorOutcome("email_not_found", undefined)).toEqual({ kind: "show", message: "noEmail" });
    expect(signInErrorOutcome(undefined, undefined)).toEqual({ kind: "show", message: "generic" });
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

describe("profileName", () => {
  it("takes the first name-like claim the provider gives", () => {
    expect(profileName({ name: " Ada ", preferred_username: "ada" })).toBe("Ada");
    expect(profileName({ preferred_username: "ada" })).toBe("ada");
    expect(profileName({ nickname: "ad", email: "ada@example.com" })).toBe("ad");
    expect(profileName({ name: "", email: "ada@example.com" })).toBe("ada");
    expect(profileName({ name: 42 })).toBe("");
  });
});
