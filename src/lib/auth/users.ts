// Which account of this app a person signed in at the OIDC provider is.
import { signUpRefusal } from "../oidc/flow";

export type AppUser = { id: string; name: string; email: string };

export type ProviderIdentity = { sub: string; name: string; email?: string; emailVerified?: boolean };

/** Codes shown by /sign-in-error. */
export type Refusal = "email_not_found" | "account_not_linked" | "unable_to_create_user";

export type ResolveDeps = {
  /** The account already joined to this provider identity. */
  findBySubject(sub: string): Promise<AppUser | null>;
  findByEmail(email: string): Promise<AppUser | null>;
  /** Join an existing account to the provider identity. */
  link(userId: string, sub: string): Promise<void>;
  /** A new account, already joined. May throw when another request just created it. */
  create(identity: { sub: string; name: string; email: string }): Promise<AppUser>;
  rename(userId: string, name: string): Promise<void>;
  /** Whether the account is already joined to a provider identity. */
  isLinked(userId: string): Promise<boolean>;
  changeEmail(userId: string, email: string): Promise<void>;
  isEmailAllowed(email: string): Promise<boolean>;
};

export type Resolved = { user: AppUser } | { refusal: Refusal };

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

async function run(identity: ProviderIdentity, deps: ResolveDeps): Promise<Resolved> {
  const known = await deps.findBySubject(identity.sub);
  if (known) {
    // The provider owns the profile: what changes there follows here.
    const user = { ...known };
    const name = identity.name.trim();
    if (name && name !== user.name) {
      await deps.rename(user.id, name);
      user.name = name;
    }
    // The address too, or the old one would keep opening this account (by
    // emailed code, or for whoever holds it next at the provider).
    const email = identity.email && identity.emailVerified === true ? normalizeEmail(identity.email) : null;
    if (email && email !== user.email && !(await deps.findByEmail(email))) {
      await deps.changeEmail(user.id, email);
      user.email = email;
    }
    return { user };
  }

  if (!identity.email) return { refusal: "email_not_found" };
  const email = normalizeEmail(identity.email);

  // An account lives under an email address. Joining one, or opening one,
  // takes a provider that vouches for the address — or anyone could sit in
  // somebody else's account.
  const existing = await deps.findByEmail(email);
  if (existing) {
    if (identity.emailVerified !== true) return { refusal: "account_not_linked" };
    // One identity at the provider per account: a second one is somebody else.
    if (await deps.isLinked(existing.id)) return { refusal: "account_not_linked" };
    await deps.link(existing.id, identity.sub);
    return { user: existing };
  }

  if (await signUpRefusal({ email, emailVerified: identity.emailVerified }, deps.isEmailAllowed)) {
    return { refusal: "unable_to_create_user" };
  }
  try {
    return { user: await deps.create({ sub: identity.sub, name: identity.name.trim(), email }) };
  } catch (err) {
    // A page load fires several requests: another one may have just created it.
    const created = await deps.findBySubject(identity.sub);
    if (created) return { user: created };
    throw err;
  }
}

// One resolution at a time per person, for the same reason.
const inFlight = new Map<string, Promise<Resolved>>();

export function resolveProviderUser(identity: ProviderIdentity, deps: ResolveDeps): Promise<Resolved> {
  const pending = inFlight.get(identity.sub);
  if (pending) return pending;
  const work = run(identity, deps).finally(() => inFlight.delete(identity.sub));
  inFlight.set(identity.sub, work);
  return work;
}
