"use client";

import { useMemo, useTransition } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { createTheme, type LangStore } from "@azrodorza/inkrr";
import { HomeLink, LangToggle, ThemeToggle } from "@azrodorza/inkrr/react";
import { setLocale } from "@/i18n/actions";
import type { Locale } from "@/i18n/config";
import { APP } from "@/lib/theme";

// The choice is kept on the device under "tierlistrr-theme"; the root layout
// applies it before the first paint.
const theme = createTheme(APP);

/**
 * The round header buttons: language, then light/dark. With `homeHref`, a home
 * link comes first (see HOME_URL in the README).
 */
export function HeaderTools({ homeHref }: { homeHref?: string | null }) {
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [, start] = useTransition();

  // The language lives in the cookie next-intl reads on the server: a click
  // writes it, then the page is rendered again in the other language.
  const lang = useMemo<LangStore>(
    () => ({
      get: () => locale,
      set: (next) =>
        start(async () => {
          await setLocale(next);
          router.refresh();
        }),
      subscribe: () => () => {},
    }),
    [locale, router],
  );

  return (
    <div className="top-tools">
      {homeHref ? <HomeLink href={homeHref} lang={locale} /> : null}
      <LangToggle lang={lang} />
      <ThemeToggle theme={theme} lang={locale} />
    </div>
  );
}
