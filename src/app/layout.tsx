import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

/** viewport-fit=cover giver env(safe-area-inset-*) på iPhone, så bundbjælken kan holde fri af hjem-indikatoren. */
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#020207" };

export const metadata: Metadata = {
  title: { default: "Grvty", template: "%s · Grvty" },
  description: "Én karriere. Mange kredsløb. Grvty er platformen for porteføljekarrierer: konsulentopgaver, fractional-roller og ejerandele ét sted.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={inter.variable}>
      <body className="antialiased">
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
