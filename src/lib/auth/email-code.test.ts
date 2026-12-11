import { describe, expect, it } from "vitest";
import { checkCode, CODE_TTL_MS, isEmail, issueCode, MAX_ATTEMPTS, newCode, rateLimiter, type CodeStore, type StoredCode } from "./email-code";

function memory() {
  const codes = new Map<string, StoredCode>();
  const store: CodeStore = {
    put: async (email, code) => void codes.set(email, code),
    get: async (email) => codes.get(email) ?? null,
    countAttempt: async (email) => {
      const code = codes.get(email);
      return code ? ++code.attempts : null;
    },
    remove: async (email) => codes.delete(email),
  };
  return { codes, store };
}

const EMAIL = "ada@example.com";

describe("emailed sign-in code", () => {
  it("is six digits and never stored as such", async () => {
    const { codes, store } = memory();
    const code = await issueCode(EMAIL, store, 0);
    expect(code).toMatch(/^\d{6}$/);
    expect(JSON.stringify([...codes.values()])).not.toContain(code);
    for (let i = 0; i < 50; i++) expect(newCode()).toMatch(/^\d{6}$/);
  });

  it("works once", async () => {
    const { store } = memory();
    const code = await issueCode(EMAIL, store, 0, "123456");
    expect(await checkCode(EMAIL, code, store, 1000)).toBe(true);
    expect(await checkCode(EMAIL, code, store, 2000)).toBe(false);
  });

  it("belongs to one address", async () => {
    const { store } = memory();
    await issueCode(EMAIL, store, 0, "123456");
    expect(await checkCode("eve@example.com", "123456", store, 1000)).toBe(false);
    expect(await checkCode(EMAIL, "123456", store, 1000)).toBe(true);
  });

  it("expires after ten minutes", async () => {
    const { codes, store } = memory();
    await issueCode(EMAIL, store, 0, "123456");
    expect(await checkCode(EMAIL, "123456", store, CODE_TTL_MS)).toBe(false);
    expect(codes.size).toBe(0);
  });

  it("dies after three wrong guesses, even for the right code", async () => {
    const { store } = memory();
    await issueCode(EMAIL, store, 0, "123456");
    for (let i = 0; i < MAX_ATTEMPTS; i++) expect(await checkCode(EMAIL, "000000", store, 1000)).toBe(false);
    expect(await checkCode(EMAIL, "123456", store, 1000)).toBe(false);
  });

  it("still accepts the right code after two wrong guesses", async () => {
    const { store } = memory();
    await issueCode(EMAIL, store, 0, "123456");
    expect(await checkCode(EMAIL, "000000", store, 1000)).toBe(false);
    expect(await checkCode(EMAIL, "111111", store, 1000)).toBe(false);
    expect(await checkCode(EMAIL, "123456", store, 1000)).toBe(true);
  });

  it("signs in once when the right code arrives twice together", async () => {
    const { store } = memory();
    await issueCode(EMAIL, store, 0, "123456");
    const results = await Promise.all([checkCode(EMAIL, "123456", store, 1000), checkCode(EMAIL, "123456", store, 1000)]);
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("is replaced by a newer one", async () => {
    const { store } = memory();
    await issueCode(EMAIL, store, 0, "111111");
    await issueCode(EMAIL, store, 1, "222222");
    expect(await checkCode(EMAIL, "111111", store, 1000)).toBe(false);
    expect(await checkCode(EMAIL, "222222", store, 1000)).toBe(true);
  });
});

describe("isEmail", () => {
  it("accepts addresses and refuses the rest", () => {
    expect(isEmail("ada@example.com")).toBe(true);
    for (const bad of ["", "ada", "ada@", "@example.com", "a b@example.com", "ada@example", `${"a".repeat(250)}@example.com`]) {
      expect(isEmail(bad)).toBe(false);
    }
  });
});

describe("rateLimiter", () => {
  it("lets a few through per window, per key", () => {
    const allow = rateLimiter(2, 1000);
    expect(allow("a", 0)).toBe(true);
    expect(allow("a", 10)).toBe(true);
    expect(allow("a", 20)).toBe(false);
    expect(allow("b", 20)).toBe(true);
    expect(allow("a", 1001)).toBe(true);
  });
});
