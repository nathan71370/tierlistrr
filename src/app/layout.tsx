import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthOptionsProvider } from "@/components/auth/AuthOptions";
import { oidc } from "@/lib/auth/site";
import { bootScript } from "@azrodorza/inkrr";
import "@azrodorza/inkrr/fonts.css";
import "./globals.css";
import { InlineScript } from "@/components/InlineScript";
import { PwaRegister } from "@/components/PwaRegister";
import { APP } from "@/lib/theme";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home");
  return {
    title: `Tierlistrr — ${t("footerTagline")}`,
    description: t("heroSubtitle"),
    applicationName: "Tierlistrr",
    appleWebApp: { capable: true, title: "Tierlistrr", statusBarStyle: "default" },
  };
}

// App-like feel on mobile: no pinch / double-tap zoom.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#ffffff",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  return (
    // suppressHydrationWarning: the inline script below sets data-theme before React loads.
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
        {/* Light or dark before the first paint (the language comes from the server). */}
        <InlineScript html={bootScript(APP, { lang: false })} />
      </head>
      <body className="flex min-h-full flex-col">
        <NextIntlClientProvider>
          <AuthOptionsProvider
            value={{ oidc: oidc ? { name: oidc.name, only: oidc.only, autoSignIn: oidc.autoSignIn } : null }}
          >
            {children}
          </AuthOptionsProvider>
        </NextIntlClientProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
