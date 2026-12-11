import { describe, expect, it } from "vitest";
import { signInErrorMessage, signUpRefusal } from "./flow";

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
