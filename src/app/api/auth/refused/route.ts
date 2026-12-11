import { NextResponse } from "next/server";
import { oidcAuth } from "@/lib/auth/oidc";
import { appUrl } from "@/lib/auth/site";
import { getSessionState } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Where someone lands who signed in at the provider but may not have an
 * account here: the app's side of that session is dropped (the provider's is
 * left alone) and the reason is shown.
 */
export async function GET(request: Request) {
  const { refusal } = await getSessionState();
  const base = appUrl ?? new URL(request.url).origin;
  if (!refusal || !oidcAuth) return NextResponse.redirect(new URL("/", base), { status: 302 });
  const response = NextResponse.redirect(new URL(`/sign-in-error?error=${refusal}`, base), { status: 302 });
  response.headers.set("cache-control", "no-store");
  for (const cookie of oidcAuth.endSessionCookies()) response.headers.append("set-cookie", cookie);
  return response;
}
