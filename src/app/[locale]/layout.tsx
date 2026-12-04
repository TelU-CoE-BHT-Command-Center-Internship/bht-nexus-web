import type { Metadata, Viewport } from "next";
import { inter } from "@/app/fonts";
import { LOCALES } from "@/i18n/locales";
import { pageLocale } from "@/i18n/page-locale";
import { pageText } from "@/i18n/page-text";
import "../globals.css";

export const dynamicParams = false;

export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const locale = await pageLocale(params);
  return {
    title: { default: "BHT Nexus", template: "%s | BHT Nexus" },
    description: pageText(locale).site.description,
  };
}

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#ffffff",
};

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const locale = await pageLocale(params);
  return (
    <html
      className={inter.variable}
      data-scroll-behavior="smooth"
      lang={locale}
    >
      <body>{children}</body>
    </html>
  );
}
