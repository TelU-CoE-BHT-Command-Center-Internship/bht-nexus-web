import academicTexts from "@data/content/academic.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof academicTexts)["id"]> = academicTexts;

/** Words of this feature, from data/content/academic.json. */
export const academicText = (locale: Locale) => texts[locale];
export type AcademicText = ReturnType<typeof academicText>;
