import scraperSearchTexts from "@data/content/scraper-search.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof scraperSearchTexts)["id"]> =
  scraperSearchTexts;

/** Words of this feature, from data/content/scraper-search.json. */
export const scraperSearchText = (locale: Locale) => texts[locale];
export type ScraperSearchText = ReturnType<typeof scraperSearchText>;
