"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { MailCheck } from "lucide-react";
import { authClient, signInWithProvider } from "@/lib/auth-client";
import { useAuthOptions } from "./AuthOptions";
import { checkEmailAllowed } from "@/lib/auth-actions";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Label, Input } from "@/components/ui/Field";

/**
 * What a "Sign in" button does. With OIDC_ONLY there is nothing to choose, so
 * the click leaves for the provider at once; the dialog only opens if that
 * could not start.
 */
export function useBeginSignIn(openDialog: () => void): () => void {
  const { oidc } = useAuthOptions();
  return () => {
    if (!oidc?.only) return openDialog();
    void signInWithProvider().then((ok) => {
      if (!ok) openDialog();
    });
  };
}

export function SignInModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("auth");
  const tc = useTranslations("common");
  const router = useRouter();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const { oidc } = useAuthOptions();
  const [leaving, setLeaving] = useState(false);

  function viaProvider() {
    setError(null);
    setLeaving(true);
    void signInWithProvider().then((ok) => {
      if (ok) return; // the browser is on its way to the provider
      setLeaving(false);
      setError(t("errorProvider"));
    });
  }

  function close() {
    setStep("email");
    setCode("");
    setError(null);
    onClose();
  }

  function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      if (!(await checkEmailAllowed(email.trim()))) {
        setError(t("errorNotAllowed"));
        return;
      }
      const { error } = await authClient.emailOtp.sendVerificationOtp({
        email: email.trim(),
        type: "sign-in",
      });
      if (error) {
        setError(error.status === 403 ? t("errorNotAllowed") : t("errorSend"));
        return;
      }
      setStep("code");
    });
  }

  function verify(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    start(async () => {
      const { error } = await authClient.signIn.emailOtp({
        email: email.trim(),
        otp: code.trim(),
      });
      if (error) {
        setError(error.status === 403 ? t("errorNotAllowed") : t("errorVerify"));
        return;
      }
      close();
      router.refresh();
    });
  }

  return (
    <Modal open={open} onClose={close} title={t("title")}>
      {oidc?.only ? (
        <div className="space-y-4">
          {/* Only shown when the direct journey could not start. */}
          <p className="text-sm text-terracotta">{error ?? t("errorProvider")}</p>
          <div className="flex justify-end">
            <Button type="button" disabled={leaving} onClick={viaProvider}>
              {leaving ? t("redirecting", { provider: oidc.name }) : t("continueWith", { provider: oidc.name })}
            </Button>
          </div>
        </div>
      ) : step === "email" ? (
        <form onSubmit={sendCode} className="space-y-4">
          {oidc ? (
            <>
              <Button type="button" className="w-full" disabled={leaving} onClick={viaProvider}>
                {leaving ? t("redirecting", { provider: oidc.name }) : t("continueWith", { provider: oidc.name })}
              </Button>
              <p className="kicker text-center">{t("orByEmail")}</p>
            </>
          ) : null}
          <p className="text-sm leading-relaxed text-ink-soft">{t("emailIntro")}</p>
          <div>
            <Label htmlFor="signin-email">{t("emailLabel")}</Label>
            <Input
              id="signin-email"
              type="email"
              value={email}
              autoFocus
              required
              placeholder={t("emailPlaceholder")}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {error ? <p className="text-sm text-terracotta">{error}</p> : null}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={close}>
              {tc("cancel")}
            </Button>
            <Button type="submit" disabled={pending || !email.trim()}>
              {pending ? t("sending") : t("sendCode")}
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4">
          <p className="flex items-center gap-2 text-sm text-ink-soft">
            <MailCheck size={16} className="text-sage" />
            {t("codeSentTo", { email })}
          </p>
          <div>
            <Label htmlFor="signin-code">{t("codeLabel")}</Label>
            <Input
              id="signin-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              autoFocus
              required
              placeholder="123456"
              className="text-center text-lg tracking-[0.4em]"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </div>
          {error ? <p className="text-sm text-terracotta">{error}</p> : null}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              className="kicker hover:text-ink"
              onClick={() => {
                setStep("email");
                setCode("");
                setError(null);
              }}
            >
              {t("changeEmail")}
            </button>
            <Button type="submit" disabled={pending || code.length < 6}>
              {pending ? t("verifying") : t("verify")}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
