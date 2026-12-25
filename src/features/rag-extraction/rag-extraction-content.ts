import extractionTexts from "@data/content/rag-extraction.json";
import type { Locale } from "@/i18n/locales";

type RagExtractionTexts = (typeof extractionTexts)["id"];

// The words are in data/content/rag-extraction.json, one set per language with the same keys.
const pageCopy: Record<Locale, RagExtractionTexts> = extractionTexts;

export function getExtractionPageCopy(locale: Locale) {
  return pageCopy[locale];
}
