import type { Metadata, Viewport } from "next";
import { Big_Shoulders, Chakra_Petch, JetBrains_Mono } from "next/font/google";
import type { ReactNode } from "react";
import { FeedbackProvider } from "@/components/ui/feedback";
import { I18nProvider } from "@/i18n/client";
import { features } from "@/i18n/features";
import { getDict } from "@/i18n/server";
import "./globals.css";

// "Grid": Big Shoulders (judul kondensasi tebal, dipakai bertekstur di hero), Chakra Petch (teks/UI bersudut teknis),
// JetBrains Mono (label HUD, ID, status). Judul = elemen LCP → "optional" tanpa swap terlambat.
const display = Big_Shoulders({ subsets: ["latin"], weight: ["700", "900"], variable: "--font-grid-display", display: "optional" });
const text = Chakra_Petch({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-grid-text", display: "swap", preload: false });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-grid-mono", display: "swap", preload: false });

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getDict();
  return {
    // URL absolut untuk og:image/twitter:image (preview link di Discord, WhatsApp, X)
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://databridge.arrrstudio.com"),
    title: { default: t.meta.title, template: "%s · ARRR DataBridge" },
    description: t.meta.description,
    applicationName: "ARRR DataBridge",
    openGraph: {
      type: "website",
      siteName: "ARRR DataBridge",
      title: t.meta.title,
      description: t.meta.description,
      locale: locale === "id" ? "id_ID" : "en_US",
    },
    twitter: { card: "summary_large_image", title: t.meta.title, description: t.meta.description },
  };
}

export const viewport: Viewport = { themeColor: "#060805", colorScheme: "dark" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { locale, t } = await getDict();
  return (
    <html lang={locale} className={`${display.variable} ${text.variable} ${mono.variable}`}>
      <body className="min-h-dvh">
        <I18nProvider locale={locale} t={t} f={features[locale]}>
          <FeedbackProvider labels={{ confirm: t.common.confirm, cancel: t.common.cancel, typeToConfirm: t.common.typeToConfirm }}>
            {children}
          </FeedbackProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
