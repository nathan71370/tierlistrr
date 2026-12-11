import { describe, expect, it } from "vitest";
import { readOidcConfig } from "./config";

const full = {
  OIDC_ISSUER: "https://id.example.com/",
  OIDC_CLIENT_ID: "tierlistrr",
  OIDC_CLIENT_SECRET: "s3cret",
};

describe("readOidcConfig", () => {
  it("is off when no OIDC variable is set", () => {
    expect(readOidcConfig({})).toBeNull();
  });

  it("reads the provider and derives the discovery address from the issuer", () => {
    expect(readOidcConfig(full)).toEqual({
      providerId: "oidc",
      // As typed: the provider's own documents must name the very same issuer.
      issuer: "https://id.example.com/",
      discoveryUrl: "https://id.example.com/.well-known/openid-configuration",
      clientId: "tierlistrr",
      clientSecret: "s3cret",
      scopes: ["openid", "profile", "email"],
      name: "SSO",
      only: false,
      autoSignIn: false,
    });
  });

  it("reads the optional name and switches", () => {
    const config = readOidcConfig({
      ...full,
      OIDC_PROVIDER_NAME: " Authentik ",
      OIDC_ONLY: "true",
      OIDC_AUTO_SIGN_IN: "1",
    });
    expect(config).toMatchObject({ name: "Authentik", only: true, autoSignIn: true });
  });

  it("reads extra scopes, e.g. for providers that only refresh with offline_access", () => {
    expect(readOidcConfig({ ...full, OIDC_SCOPES: "openid profile email offline_access" })?.scopes).toEqual([
      "openid",
      "profile",
      "email",
      "offline_access",
    ]);
  });

  it("refuses a half-filled configuration rather than starting without sign-in", () => {
    expect(() => readOidcConfig({ OIDC_ISSUER: "https://id.example.com" })).toThrow(
      /OIDC_CLIENT_ID, OIDC_CLIENT_SECRET/,
    );
    expect(() => readOidcConfig({ OIDC_CLIENT_ID: "x" })).toThrow(/OIDC_ISSUER/);
  });

  it("refuses an issuer that is not an http(s) address", () => {
    expect(() => readOidcConfig({ ...full, OIDC_ISSUER: "id.example.com" })).toThrow(/OIDC_ISSUER/);
  });

  it("refuses the switches without a provider", () => {
    expect(() => readOidcConfig({ OIDC_ONLY: "true" })).toThrow(/OIDC_ISSUER/);
  });
});
