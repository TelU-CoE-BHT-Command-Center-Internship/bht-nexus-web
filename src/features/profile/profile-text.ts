import profileTexts from "@data/content/profile.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof profileTexts)["id"]> = profileTexts;

/** Words of this feature, from data/content/profile.json. */
export const profileText = (locale: Locale) => texts[locale];
export type ProfileText = ReturnType<typeof profileText>;
