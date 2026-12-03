import administrationTexts from "@data/content/administration.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof administrationTexts)["id"]> =
  administrationTexts;

/** Words of this feature, from data/content/administration.json. */
export const administrationText = (locale: Locale) => texts[locale];
export type AdministrationText = ReturnType<typeof administrationText>;
