import { describe, expect, it } from "vitest";
import { resolveProviderUser, type AppUser, type ResolveDeps } from "./users";

function world(options: { allowed?: boolean } = {}) {
  const users: AppUser[] = [];
  const links = new Map<string, string>();
  const deps: ResolveDeps = {
    findBySubject: async (sub) => users.find((u) => u.id === links.get(sub)) ?? null,
    findByEmail: async (email) => users.find((u) => u.email === email) ?? null,
    link: async (userId, sub) => void links.set(sub, userId),
    create: async ({ sub, name, email }) => {
      if (users.some((u) => u.email === email)) throw new Error("UNIQUE");
      const user = { id: `u${users.length + 1}`, name, email };
      users.push(user);
      links.set(sub, user.id);
      return user;
    },
    rename: async (userId, name) => void (users.find((u) => u.id === userId)!.name = name),
    isLinked: async (userId) => [...links.values()].includes(userId),
    changeEmail: async (userId, email) => void (users.find((u) => u.id === userId)!.email = email),
    isEmailAllowed: async () => options.allowed ?? true,
  };
  return { users, links, deps };
}

describe("resolveProviderUser", () => {
  it("opens an account for a new person whose address the provider vouches for", async () => {
    const w = world();
    const result = await resolveProviderUser({ sub: "42", name: "Ada", email: "Ada@Example.com", emailVerified: true }, w.deps);
    expect(result).toEqual({ user: { id: "u1", name: "Ada", email: "ada@example.com" } });
    expect(w.links.get("42")).toBe("u1");
  });

  it("finds the same account again by the provider's identifier, whatever the address has become", async () => {
    const w = world();
    await resolveProviderUser({ sub: "42", name: "Ada", email: "ada@example.com", emailVerified: true }, w.deps);
    const again = await resolveProviderUser({ sub: "42", name: "Ada", email: "other@example.com", emailVerified: false }, w.deps);
    expect(again).toEqual({ user: { id: "u1", name: "Ada", email: "ada@example.com" } });
    expect(w.users).toHaveLength(1);
  });

  it("follows an address changed at the provider, once it vouches for it and nobody else has it", async () => {
    const w = world();
    await resolveProviderUser({ sub: "42", name: "Ada", email: "ada@example.com", emailVerified: true }, w.deps);
    const moved = await resolveProviderUser({ sub: "42", name: "Ada", email: "New@Example.com", emailVerified: true }, w.deps);
    expect(moved).toMatchObject({ user: { id: "u1", email: "new@example.com" } });

    w.users.push({ id: "other", name: "Bob", email: "bob@example.com" });
    const taken = await resolveProviderUser({ sub: "42", name: "Ada", email: "bob@example.com", emailVerified: true }, w.deps);
    expect(taken).toMatchObject({ user: { id: "u1", email: "new@example.com" } });
  });

  it("does not join a second provider identity to an account that already has one", async () => {
    const w = world();
    await resolveProviderUser({ sub: "42", name: "Ada", email: "ada@example.com", emailVerified: true }, w.deps);
    const second = await resolveProviderUser({ sub: "43", name: "Eve", email: "ada@example.com", emailVerified: true }, w.deps);
    expect(second).toEqual({ refusal: "account_not_linked" });
    expect(w.links.has("43")).toBe(false);
  });

  it("follows a name changed at the provider", async () => {
    const w = world();
    await resolveProviderUser({ sub: "42", name: "Ada", email: "ada@example.com", emailVerified: true }, w.deps);
    const again = await resolveProviderUser({ sub: "42", name: "Ada L.", email: "ada@example.com", emailVerified: true }, w.deps);
    expect(again).toMatchObject({ user: { name: "Ada L." } });
    expect(w.users[0].name).toBe("Ada L.");
  });

  it("joins an account that already uses the address when the provider vouches for it", async () => {
    const w = world();
    w.users.push({ id: "old", name: "Ada", email: "ada@example.com" });
    const result = await resolveProviderUser({ sub: "42", name: "Ada", email: "ada@example.com", emailVerified: true }, w.deps);
    expect(result).toMatchObject({ user: { id: "old" } });
    expect(w.links.get("42")).toBe("old");
    expect(w.users).toHaveLength(1);
  });

  it("does not hand an existing account to an unproven address", async () => {
    const w = world();
    w.users.push({ id: "old", name: "Ada", email: "ada@example.com" });
    for (const emailVerified of [false, undefined]) {
      const result = await resolveProviderUser({ sub: "666", name: "Eve", email: "ada@example.com", emailVerified }, w.deps);
      expect(result).toEqual({ refusal: "account_not_linked" });
    }
    expect(w.links.size).toBe(0);
  });

  it("opens no account without a proven address, or outside the allowlist", async () => {
    const w = world();
    expect(await resolveProviderUser({ sub: "1", name: "A" }, w.deps)).toEqual({ refusal: "email_not_found" });
    expect(await resolveProviderUser({ sub: "2", name: "B", email: "b@example.com", emailVerified: false }, w.deps)).toEqual({
      refusal: "unable_to_create_user",
    });
    const closed = world({ allowed: false });
    expect(await resolveProviderUser({ sub: "3", name: "C", email: "c@example.com", emailVerified: true }, closed.deps)).toEqual({
      refusal: "unable_to_create_user",
    });
    expect(w.users).toHaveLength(0);
    expect(closed.users).toHaveLength(0);
  });

  it("still lets in someone already known when the allowlist no longer has them", async () => {
    const w = world({ allowed: false });
    w.users.push({ id: "old", name: "Ada", email: "ada@example.com" });
    w.links.set("42", "old");
    expect(await resolveProviderUser({ sub: "42", name: "Ada", email: "ada@example.com", emailVerified: true }, w.deps)).toMatchObject({
      user: { id: "old" },
    });
  });

  it("creates one account when several requests arrive together", async () => {
    const w = world();
    const identity = { sub: "42", name: "Ada", email: "ada@example.com", emailVerified: true };
    const results = await Promise.all([1, 2, 3].map(() => resolveProviderUser(identity, w.deps)));
    expect(w.users).toHaveLength(1);
    for (const r of results) expect(r).toMatchObject({ user: { id: "u1" } });
  });
});
