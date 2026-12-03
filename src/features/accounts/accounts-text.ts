import accountsTexts from "@data/content/accounts.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof accountsTexts)["id"]> = accountsTexts;

/** Words of this feature, from data/content/accounts.json. */
export const accountsText = (locale: Locale) => texts[locale];
export type AccountsText = ReturnType<typeof accountsText>;
