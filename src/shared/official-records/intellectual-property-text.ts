import intellectualPropertyTexts from "@data/content/intellectual-property.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof intellectualPropertyTexts)["id"]> =
  intellectualPropertyTexts;

/** Words of this feature, from data/content/intellectual-property.json. */
export const intellectualPropertyText = (locale: Locale) => texts[locale];
export type IntellectualPropertyText = ReturnType<
  typeof intellectualPropertyText
>;
