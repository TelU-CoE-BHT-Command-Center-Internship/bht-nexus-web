import accountSessionTexts from "@data/content/account-session.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof accountSessionTexts)["id"]> =
  accountSessionTexts;

/** Words of this feature, from data/content/account-session.json. */
export const accountSessionText = (locale: Locale) => texts[locale];
export type AccountSessionText = ReturnType<typeof accountSessionText>;
