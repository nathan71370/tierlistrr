import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SiteHeader } from "@/components/SiteHeader";
import { AUTO_BACK_COOKIE, signInErrorOutcome } from "@/lib/oidc/flow";

export const dynamic = "force-dynamic";

// Where a sign-in through the OIDC provider lands when it fails. A silent
// attempt that finds nobody is not a failure: straight back to the page.
export default async function SignInError({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : undefined;
  const silentFrom = (await cookies()).get(AUTO_BACK_COOKIE)?.value;
  const outcome = signInErrorOutcome(error, silentFrom ? decodeURIComponent(silentFrom) : undefined);
  if (outcome.kind === "back") redirect(outcome.to);

  const t = await getTranslations("signInError");
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-5 py-16">
        <h1 className="display text-4xl text-ink">{t("title")}</h1>
        <p className="mt-4 leading-relaxed text-ink-soft">{t(outcome.message)}</p>
        <p className="mt-2 leading-relaxed text-ink-soft">{t("readOnly")}</p>
        {error ? <p className="kicker mt-6">{t("code", { code: error.slice(0, 60) })}</p> : null}
        <p className="mt-8">
          <Link href="/" className="underline underline-offset-4 hover:text-ink">
            {t("back")}
          </Link>
        </p>
      </main>
    </>
  );
}
