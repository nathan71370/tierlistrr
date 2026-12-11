// Sign-in with a six-digit code sent by email. The code is kept hashed, lives
// ten minutes, and dies after three wrong guesses.
import { createHash, randomInt, timingSafeEqual } from "node:crypto";

export const CODE_TTL_MS = 10 * 60 * 1000;
export const MAX_ATTEMPTS = 3;

export type StoredCode = { hash: string; attempts: number; expiresAt: number };

export type CodeStore = {
  /** Replaces any code already waiting for this address. */
  put(email: string, code: StoredCode): Promise<void>;
  get(email: string): Promise<StoredCode | null>;
  setAttempts(email: string, attempts: number): Promise<void>;
  remove(email: string): Promise<void>;
};

export const hashCode = (email: string, code: string) => createHash("sha256").update(`${email}\n${code}`).digest("hex");

export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

export const isEmail = (value: string) => value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

export async function issueCode(email: string, store: CodeStore, now: number, code = newCode()): Promise<string> {
  await store.put(email, { hash: hashCode(email, code), attempts: 0, expiresAt: now + CODE_TTL_MS });
  return code;
}

/** True once, for the right code, in time. A code that worked cannot work again. */
export async function checkCode(email: string, code: string, store: CodeStore, now: number): Promise<boolean> {
  const stored = await store.get(email);
  if (!stored) return false;
  if (stored.expiresAt <= now || stored.attempts >= MAX_ATTEMPTS) {
    await store.remove(email);
    return false;
  }
  const expected = Buffer.from(stored.hash, "hex");
  const given = Buffer.from(hashCode(email, code), "hex");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
    const attempts = stored.attempts + 1;
    if (attempts >= MAX_ATTEMPTS) await store.remove(email);
    else await store.setAttempts(email, attempts);
    return false;
  }
  await store.remove(email);
  return true;
}

/** At most `limit` events per `windowMs` for each key; kept in memory. */
export function rateLimiter(limit: number, windowMs: number) {
  const seen = new Map<string, number[]>();
  return (key: string, now: number): boolean => {
    const recent = (seen.get(key) ?? []).filter((at) => now - at < windowMs);
    if (recent.length >= limit) {
      seen.set(key, recent);
      return false;
    }
    recent.push(now);
    seen.set(key, recent);
    if (seen.size > 5000) for (const [k, v] of seen) if (v.every((at) => now - at >= windowMs)) seen.delete(k);
    return true;
  };
}
