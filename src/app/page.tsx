import { getTranslations } from "next-intl/server";
import { getAllTierlists } from "@/lib/data";
import { getCurrentSession } from "@/lib/session";
import { readHomeUrl } from "@/lib/home";
import { SiteHeader } from "@/components/SiteHeader";
import { CreateTierlistButton } from "@/components/CreateTierlistButton";
import { TierlistCard } from "@/components/TierlistCard";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [lists, session, t] = await Promise.all([
    getAllTierlists(),
    getCurrentSession(),
    getTranslations("home"),
  ]);
  const currentUserId = session?.user?.id ?? null;
  // Read at each request; the home button is for signed-in people only.
  const homeHref = readHomeUrl(process.env);

  // The titles carry emphasis tags; in this look the type itself does the work.
  const richTags = {
    em: (c: React.ReactNode) => <>{c}</>,
    hot: (c: React.ReactNode) => <>{c}</>,
  };

  return (
    <>
      <SiteHeader homeHref={currentUserId ? homeHref : null} />
      <main className="mx-auto w-full max-w-[860px] flex-1 px-4 py-7 sm:px-5 sm:py-9">
        <section className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="max-w-xl">
            <p className="caption mb-2">{t("kicker")}</p>
            <h1 className="display text-[clamp(26px,3.2vw,36px)]">
              {t.rich("heroTitle", richTags)}
            </h1>
            <p className="mt-2.5 text-muted">{t("heroSubtitle")}</p>
          </div>
          {lists.length > 0 ? <CreateTierlistButton /> : null}
        </section>

        {lists.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line px-4 py-[72px] text-center">
            <p className="display text-[21px]">{t.rich("emptyTitle", richTags)}</p>
            <p className="text-muted">{t("emptySubtitle")}</p>
            <div className="mt-1">
              <CreateTierlistButton />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lists.map((list) => (
              <TierlistCard key={list.id} list={list} currentUserId={currentUserId} />
            ))}
          </div>
        )}
      </main>

      <footer className="mx-auto flex w-full max-w-[860px] flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 pb-6 text-[13px] text-muted sm:px-5">
        <span>{t("footerStatus")}</span>
        <span>{t("footerTagline")}</span>
      </footer>
    </>
  );
}
