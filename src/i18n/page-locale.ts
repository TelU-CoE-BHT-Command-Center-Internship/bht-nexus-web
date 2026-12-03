import { notFound } from "next/navigation";
import { isLocale, type Locale } from "./locales";

/** The language of a page, from the `[locale]` segment. An unknown value is a 404. */
export async function pageLocale(
  params: Promise<{ locale: string }>,
): Promise<Locale> {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  return locale;
}
