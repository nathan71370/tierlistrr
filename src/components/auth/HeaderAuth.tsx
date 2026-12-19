"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { LogOut, Pencil, UserRound } from "lucide-react";
import { useSession, signOut, trySilentSignIn } from "@/lib/auth-client";
import { useAuthOptions } from "./AuthOptions";
import { Button, buttonClasses } from "@/components/ui/Button";
import { accountLink } from "@/lib/oidc/flow";
import { cn } from "@/lib/utils";
import { SignInModal, useBeginSignIn } from "./SignInModal";
import { ProfileModal } from "./ProfileModal";

export function HeaderAuth() {
  const t = useTranslations("header");
  const { data, isPending, isRefetching } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, startSignOut] = useTransition();

  const user = data?.user;
  // The session is re-checked every time the tab comes back to the
  // foreground. Only the very first load may swap the header for a skeleton:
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
    if (autoSignIn && anonymous) trySilentSignIn();
  }, [autoSignIn, anonymous]);

  return (
    <>
      {loading ? (
        <div className="h-[34px] w-24 animate-pulse rounded-[10px] bg-sunk motion-reduce:animate-none" />
      ) : user ? (
        <div className="flex min-w-0 items-center gap-2">
          {oidc?.only ? (
            // The provider owns the name: it is refreshed at each sign-in.
            <span className="max-w-[92px] min-w-0 truncate text-sm font-medium text-muted sm:max-w-[200px]">
              {user.name?.trim() || user.email.split("@")[0]}
            </span>
          ) : (
            <button
              onClick={() => setProfileOpen(true)}
              title={t("editName")}
              className="group inline-flex max-w-[92px] min-w-0 items-center gap-1.5 text-sm font-medium text-muted hover:text-ink sm:max-w-[200px]"
            >
              <span className="truncate">{user.name?.trim() || user.email.split("@")[0]}</span>
              <Pencil size={13} className="shrink-0 opacity-60 transition group-hover:opacity-100" />
            </button>
          )}
          {data?.accountHref && (
            // A plain link: /auth/account is served by the proxy and leaves
            // for the provider's account page, which links back here.
            <a
              href={accountLink(data.accountHref, pathname)}
              aria-label={t("account")}
              title={t("account")}
              className={cn(buttonClasses("secondary", "sm"), "shrink-0 max-sm:w-[34px] max-sm:px-0")}
            >
              <UserRound size={15} className="sm:hidden" />
              <span className="max-sm:hidden">{t("account")}</span>
            </a>
          )}
          <Button
            size="sm"
            variant="secondary"
            disabled={signingOut}
            // On a phone the header only has room for the icon.
            aria-label={t("signOut")}
            className="shrink-0 max-sm:w-[34px] max-sm:px-0"
            onClick={() =>
              startSignOut(async () => {
                // Through the OIDC provider the page leaves to sign out there too.
                if (!(await signOut())) router.refresh();
              })
            }
          >
            <LogOut size={15} className="sm:hidden" />
            <span className="max-sm:hidden">{t("signOut")}</span>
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
