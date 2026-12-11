import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import { AuthOptionsProvider } from "@/components/auth/AuthOptions";
import { oidc } from "@/lib/auth/site";
import "./globals.css";
import { PwaRegister } from "@/components/PwaRegister";

// Self-hosted to avoid any network dependency (Google Fonts is unreachable here).
const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});

const instrumentSerif = localFont({
  src: [
    {
      path: "./fonts/instrument-serif-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/instrument-serif-latin-400-italic.woff2",
      weight: "400",
      style: "italic",
    },
  ],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Tierlistrr — crée tes tier lists",
  description:
    "Crée, visualise et range n'importe quelle tier list (fromages, sauces piquantes, cocktails…) en glissant les éléments.",
  applicationName: "Tierlistrr",
  appleWebApp: { capable: true, title: "Tierlistrr", statusBarStyle: "default" },
};

// App-like feel on mobile: no pinch / double-tap zoom.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#f7f5f0",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={`${inter.variable} ${instrumentSerif.variable} h-full`}
    >
      <head>
        <link rel="manifest" href="/manifest.webmanifest" crossOrigin="use-credentials" />
      </head>
      <body className="min-h-full flex flex-col bg-paper text-ink">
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
