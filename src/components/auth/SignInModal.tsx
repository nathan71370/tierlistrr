"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { MailCheck } from "lucide-react";
import { sendSignInCode, signInWithCode, signInWithProvider } from "@/lib/auth-client";
import { useAuthOptions } from "./AuthOptions";
import { checkEmailAllowed } from "@/lib/auth-actions";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { Label, Input } from "@/components/ui/Field";

/**
 * What a "Sign in" button does. With OIDC_ONLY there is nothing to choose, so
 * the click leaves for the provider at once.
 */
export function useBeginSignIn(openDialog: () => void): () => void {
  const { oidc } = useAuthOptions();
  return () => {
    if (!oidc?.only) return openDialog();
    signInWithProvider();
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
    signInWithProvider(); // the browser is on its way to the provider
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
      const { error } = await sendSignInCode(email.trim());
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
      const { error } = await signInWithCode(email.trim(), code.trim());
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
          <p className="text-sm font-semibold text-danger">{error ?? t("errorProvider")}</p>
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
              <p className="caption text-center">{t("orByEmail")}</p>
            </>
          ) : null}
          <p className="text-sm text-muted">{t("emailIntro")}</p>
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
          {error ? <p className="text-sm font-semibold text-danger">{error}</p> : null}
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
          <p className="flex items-center gap-2 text-sm text-muted">
            <MailCheck size={16} className="shrink-0" />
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
              className="text-center text-lg tracking-[0.4em] tabular-nums"
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            />
          </div>
          {error ? <p className="text-sm font-semibold text-danger">{error}</p> : null}
          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              className="caption underline decoration-muted underline-offset-[3px] hover:text-ink"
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
