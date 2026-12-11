import { NextResponse } from "next/server";
import { secureCookies } from "./site";

export const noStore = { "cache-control": "no-store" };

export const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: noStore });

export const sessionCookieOptions = (maxAge: number) =>
  ({ httpOnly: true, secure: secureCookies, sameSite: "lax", path: "/", maxAge }) as const;

/**
 * The caller's address, only used to slow down guessing: the last entry of
 * X-Forwarded-For is the one the nearest proxy wrote (earlier ones are
 * whatever the client claimed). Behind a tunnel everyone may share it, hence
 * roomy per-address limits.
 */
export const clientIp = (request: Request) => request.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "local";

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
