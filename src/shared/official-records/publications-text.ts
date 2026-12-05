import publicationsTexts from "@data/content/publications.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof publicationsTexts)["id"]> =
  publicationsTexts;

/** Words of this feature, from data/content/publications.json. */
export const publicationsText = (locale: Locale) => texts[locale];
export type PublicationsText = ReturnType<typeof publicationsText>;
