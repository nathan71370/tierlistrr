import { describe, expect, it } from "vitest";
import { readHomeUrl } from "./home";

describe("readHomeUrl", () => {
  it("is absent without HOME_URL", () => {
    expect(readHomeUrl({})).toBeNull();
    expect(readHomeUrl({ HOME_URL: "  " })).toBeNull();
  });

  it("keeps an http(s) address", () => {
    expect(readHomeUrl({ HOME_URL: " https://start.example.com " })).toBe("https://start.example.com");
    expect(readHomeUrl({ HOME_URL: "http://start.example.com/apps" })).toBe("http://start.example.com/apps");
  });

  it("refuses anything else", () => {
    expect(() => readHomeUrl({ HOME_URL: "start.example.com" })).toThrow(/HOME_URL/);
    expect(() => readHomeUrl({ HOME_URL: "javascript:alert(1)" })).toThrow(/HOME_URL/);
  });
});
