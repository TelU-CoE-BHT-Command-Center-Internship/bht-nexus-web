import manualSubmissionTexts from "@data/content/manual-submission.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof manualSubmissionTexts)["id"]> =
  manualSubmissionTexts;

/** Words of this feature, from data/content/manual-submission.json. */
export const manualSubmissionText = (locale: Locale) => texts[locale];
export type ManualSubmissionText = ReturnType<typeof manualSubmissionText>;
