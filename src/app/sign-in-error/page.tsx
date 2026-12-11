import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { SiteHeader } from "@/components/SiteHeader";
import { signInErrorMessage } from "@/lib/oidc/flow";

export const dynamic = "force-dynamic";

// Where a sign-in through the OIDC provider lands when it fails. (A silent
// attempt that finds nobody never comes here: it goes straight back to its page.)
export default async function SignInError({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : undefined;
  const message = signInErrorMessage(error);

  const t = await getTranslations("signInError");
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-[860px] flex-1 px-4 py-9 sm:px-5">
        <h1 className="display text-[clamp(26px,3.2vw,36px)]">{t("title")}</h1>
        <p className="mt-4 max-w-xl">{t(message)}</p>
        <p className="mt-2 max-w-xl text-muted">{t("readOnly")}</p>
        {error ? <p className="caption mt-6">{t("code", { code: error.slice(0, 60) })}</p> : null}
        <p className="mt-8">
          <Link href="/" className="font-semibold underline decoration-muted underline-offset-[3px] hover:decoration-current">
            {t("back")}
          </Link>
        </p>
      </main>
    </>
  );
}
