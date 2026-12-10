"use client";

import { createContext, useContext } from "react";

/** What the sign-in UI needs to know about the optional OIDC provider. */
export type AuthOptions = {
  oidc: { name: string; only: boolean; autoSignIn: boolean } | null;
};

const AuthOptionsContext = createContext<AuthOptions>({ oidc: null });

export function AuthOptionsProvider({ value, children }: { value: AuthOptions; children: React.ReactNode }) {
  return <AuthOptionsContext.Provider value={value}>{children}</AuthOptionsContext.Provider>;
}

export const useAuthOptions = () => useContext(AuthOptionsContext);
