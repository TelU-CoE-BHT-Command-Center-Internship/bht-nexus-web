import apiErrorTexts from "@data/content/api-errors.json";
import type { Locale } from "@/i18n/locales";

type ApiErrorTexts = (typeof apiErrorTexts)["id"];

const texts: Record<Locale, ApiErrorTexts> = apiErrorTexts;

/** Shared API, worker, export, and profile error messages, from data/content/api-errors.json. */
export const apiErrorsText = (locale: Locale) => texts[locale];
