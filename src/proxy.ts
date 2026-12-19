import { NextResponse } from "next/server";
import { oidcProxy } from "oidc-app-auth/next";
import { oidcAuth } from "@/lib/auth/oidc";

// With an OIDC provider configured, this serves /auth/login, /auth/callback,
// /auth/logout and /auth/account and renews the provider's session (a page cannot write
// cookies). Every page stays readable without signing in.
const withProvider = oidcAuth ? oidcProxy(oidcAuth, { public: () => true }) : null;

export function proxy(request: Request): Response | Promise<Response> {
  return withProvider ? withProvider(request) : NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|icons/|sw.js|manifest).*)"],
};
