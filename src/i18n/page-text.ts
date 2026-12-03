import pageTexts from "@data/content/pages.json";
import type { Locale } from "./locales";

const texts: Record<Locale, (typeof pageTexts)["id"]> = pageTexts;

/** Titles and descriptions of the workspace pages, from data/content/pages.json. */
export const pageText = (locale: Locale) => texts[locale];
