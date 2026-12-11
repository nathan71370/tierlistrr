import { describe, expect, it } from "vitest";
import { localeFromHeader } from "./config";

describe("localeFromHeader", () => {
  it("takes the first listed language the app speaks", () => {
    expect(localeFromHeader("fr-FR,fr;q=0.9,en;q=0.8")).toBe("fr");
    expect(localeFromHeader("en-GB,en;q=0.9,fr;q=0.8")).toBe("en");
    expect(localeFromHeader("de-DE,de;q=0.9,fr;q=0.5")).toBe("fr");
  });

  it("falls back to English", () => {
    expect(localeFromHeader("de,es;q=0.9")).toBe("en");
    expect(localeFromHeader("")).toBe("en");
    expect(localeFromHeader(null)).toBe("en");
  });
});
