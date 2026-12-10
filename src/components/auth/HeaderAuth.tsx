"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Pencil } from "lucide-react";
import { useSession, signOut, trySilentSignIn, holdSilentSignIn } from "@/lib/auth-client";
import { providerSignOutUrl } from "@/lib/auth-actions";
import { useAuthOptions } from "./AuthOptions";
import { Button } from "@/components/ui/Button";
import { SignInModal, useBeginSignIn } from "./SignInModal";
import { ProfileModal } from "./ProfileModal";

export function HeaderAuth() {
  const t = useTranslations("header");
  const { data, isPending, isRefetching } = useSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, startSignOut] = useTransition();

  const user = data?.user;
  // better-auth re-checks the session every time the tab comes back to the
  // foreground, and for a signed-out visitor that refetch flips isPending back
  // to true. Only the very first load may swap the header for a skeleton:
  // otherwise leaving the app to read the emailed code and coming back would
  // unmount the modal below and throw that code entry away.
  const loading = isPending && !isRefetching;

  // OIDC_AUTO_SIGN_IN: a visitor the provider already knows is signed in
  // without a click. Runs once the session is known to be absent.
  const { oidc } = useAuthOptions();
  const autoSignIn = Boolean(oidc?.autoSignIn);
  const anonymous = !isPending && !user;
  const beginSignIn = useBeginSignIn(() => setOpen(true));
  useEffect(() => {
    if (autoSignIn && anonymous) void trySilentSignIn();
  }, [autoSignIn, anonymous]);

  return (
    <>
      {loading ? (
        <div className="h-9 w-28 animate-pulse rounded-full bg-cream-deep" />
      ) : user ? (
        <div className="flex items-center gap-2">
          {oidc?.only ? (
            // The provider owns the name: it is refreshed at each sign-in.
            <span className="max-w-[100px] truncate text-sm text-ink-soft sm:max-w-[200px]">
              {user.name?.trim() || user.email.split("@")[0]}
            </span>
          ) : (
            <button
              onClick={() => setProfileOpen(true)}
              title={t("editName")}
              className="group inline-flex max-w-[100px] items-center gap-1.5 text-sm text-ink-soft hover:text-ink sm:max-w-[200px]"
            >
              <span className="truncate">{user.name?.trim() || user.email.split("@")[0]}</span>
              <Pencil size={13} className="shrink-0 opacity-60 transition group-hover:opacity-100" />
            </button>
          )}
          <Button
            size="sm"
            variant="secondary"
            disabled={signingOut}
            onClick={() =>
              startSignOut(async () => {
                // Someone who came through the OIDC provider signs out there
                // too, or the next visit would sign them straight back in.
                const providerUrl = await providerSignOutUrl().catch(() => null);
                await signOut();
                holdSilentSignIn();
                if (providerUrl) window.location.assign(providerUrl);
                else router.refresh();
              })
            }
          >
            {t("signOut")}
          </Button>
          <ProfileModal
            open={profileOpen}
            onClose={() => setProfileOpen(false)}
            initialName={user.name ?? ""}
            email={user.email}
          />
        </div>
      ) : (
        <Button size="sm" onClick={beginSignIn}>
          {t("signIn")}
        </Button>
      )}
      {/* Rendered whatever the session state is: a modal that only exists in
          the signed-out branch loses everything typed into it the moment the
          session is re-checked. */}
      <SignInModal open={open && !user} onClose={() => setOpen(false)} />
    </>
  );
}
