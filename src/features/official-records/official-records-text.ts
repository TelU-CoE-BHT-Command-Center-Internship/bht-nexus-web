import officialRecordsTexts from "@data/content/official-records.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof officialRecordsTexts)["id"]> =
  officialRecordsTexts;

/** Words shared by the official data homes, from data/content/official-records.json. */
export const officialRecordsText = (locale: Locale) => texts[locale];
export type OfficialRecordsText = ReturnType<typeof officialRecordsText>;

/** Completeness of a record as a code; its word comes from the text. */
export type OfficialRecordQuality = "complete" | "incomplete";
