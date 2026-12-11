// The database side of sign-in: accounts, their link to the OIDC provider,
// emailed codes and the sessions opened with them.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, eq, lt, sql } from "drizzle-orm";
import { db } from "@/db";
import { account, session, user, verification } from "@/db/auth-schema";
import { isEmailAllowed } from "@/lib/access";
import type { CodeStore } from "./email-code";
import type { AppUser, ResolveDeps } from "./users";

const PROVIDER = "oidc";
const CODE_PREFIX = "sign-in-code:";
export const SESSION_MAX_AGE_S = 30 * 24 * 3600;

const publicUser = { id: user.id, name: user.name, email: user.email };

export async function findUserByEmail(email: string): Promise<AppUser | null> {
  const [row] = await db.select(publicUser).from(user).where(eq(user.email, email)).limit(1);
  return row ?? null;
}

async function insertUser(values: { name: string; email: string }): Promise<AppUser> {
  const now = new Date();
  const row = { id: randomUUID(), name: values.name, email: values.email, emailVerified: true, createdAt: now, updatedAt: now };
  await db.insert(user).values(row);
  return { id: row.id, name: row.name, email: row.email };
}

async function linkProvider(userId: string, sub: string): Promise<void> {
  const now = new Date();
  await db.insert(account).values({ id: randomUUID(), accountId: sub, providerId: PROVIDER, userId, createdAt: now, updatedAt: now });
}

export const providerUsers: ResolveDeps = {
  async findBySubject(sub) {
    const [row] = await db
      .select(publicUser)
      .from(account)
      .innerJoin(user, eq(user.id, account.userId))
      .where(and(eq(account.providerId, PROVIDER), eq(account.accountId, sub)))
      .limit(1);
    return row ?? null;
  },
  findByEmail: findUserByEmail,
  link: linkProvider,
  async create({ sub, name, email }) {
    const created = await insertUser({ name, email });
    await linkProvider(created.id, sub);
    return created;
  },
  async rename(userId, name) {
    await db.update(user).set({ name, updatedAt: new Date() }).where(eq(user.id, userId));
  },
  async isLinked(userId) {
    const [row] = await db
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.providerId, PROVIDER), eq(account.userId, userId)))
      .limit(1);
    return Boolean(row);
  },
  async changeEmail(userId, email) {
    await db.update(user).set({ email, updatedAt: new Date() }).where(eq(user.id, userId));
  },
  isEmailAllowed,
};

/** The account behind an address that has just been proven with an emailed code. */
export async function userForProvenEmail(email: string): Promise<AppUser | null> {
  const existing = await findUserByEmail(email);
  if (existing) return existing;
  if (!(await isEmailAllowed(email))) return null;
  try {
    return await insertUser({ name: "", email });
  } catch {
    return findUserByEmail(email); // created by a request a moment ahead
  }
}

export async function renameUser(userId: string, name: string): Promise<void> {
  await db.update(user).set({ name, updatedAt: new Date() }).where(eq(user.id, userId));
}

export const codeStore: CodeStore = {
  async put(email, code) {
    const identifier = CODE_PREFIX + email;
    const now = new Date();
    await db.delete(verification).where(eq(verification.identifier, identifier));
    await db.delete(verification).where(lt(verification.expiresAt, now));
    await db.insert(verification).values({
      id: randomUUID(),
      identifier,
      value: `${code.hash}:${code.attempts}`,
      expiresAt: new Date(code.expiresAt),
      createdAt: now,
      updatedAt: now,
    });
  },
  async get(email) {
    const [row] = await db.select().from(verification).where(eq(verification.identifier, CODE_PREFIX + email)).limit(1);
    if (!row) return null;
    const [hash, attempts] = row.value.split(":");
    return { hash, attempts: Number(attempts) || 0, expiresAt: row.expiresAt.getTime() };
  },
  async countAttempt(email) {
    // In one statement, so guesses sent together cannot share a count. The
    // value is "<64 hex>:<attempts>".
    const rows = await db
      .update(verification)
      .set({ value: sql`substr(${verification.value}, 1, 65) || (CAST(substr(${verification.value}, 66) AS INTEGER) + 1)` })
      .where(eq(verification.identifier, CODE_PREFIX + email))
      .returning({ value: verification.value });
    return rows.length ? Number(rows[0].value.split(":")[1]) || 0 : null;
  },
  async remove(email) {
    const rows = await db
      .delete(verification)
      .where(eq(verification.identifier, CODE_PREFIX + email))
      .returning({ id: verification.id });
    return rows.length > 0;
  },
};

// The cookie holds a random token; the database only keeps its hash, so a
// copy of the database opens nobody's session.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Opens a session and returns the token to put in the cookie. */
export async function openSession(userId: string, request: Request): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await db.delete(session).where(lt(session.expiresAt, now));
  await db.insert(session).values({
    id: randomUUID(),
    token: hashToken(token),
    userId,
    expiresAt: new Date(now.getTime() + SESSION_MAX_AGE_S * 1000),
    createdAt: now,
    updatedAt: now,
    userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
  });
  return token;
}

export async function userOfSession(token: string): Promise<AppUser | null> {
  const [row] = await db
    .select({ ...publicUser, expiresAt: session.expiresAt })
    .from(session)
    .innerJoin(user, eq(user.id, session.userId))
    .where(eq(session.token, hashToken(token)))
    .limit(1);
  if (!row || row.expiresAt.getTime() <= Date.now()) return null;
  return { id: row.id, name: row.name, email: row.email };
}

export async function closeSession(token: string): Promise<void> {
  await db.delete(session).where(eq(session.token, hashToken(token)));
}
