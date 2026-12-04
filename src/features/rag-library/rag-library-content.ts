import ragLibraryTexts from "@data/content/rag-library.json";
import type { NexusDocumentRecord } from "@/features/document-workspace/document-content";
import type { Locale } from "@/i18n/locales";

export type RagDocument = NexusDocumentRecord;

type RagLibraryTexts = (typeof ragLibraryTexts)["id"];

export type NexusRagLibraryContent = RagLibraryTexts & {
  locale: Locale;
};

// The words are in data/content/rag-library.json, one set per language with the same keys.
const libraryCopy: Record<Locale, RagLibraryTexts> = ragLibraryTexts;

export function getNexusRagLibraryContent(
  locale: Locale,
): NexusRagLibraryContent {
  return { ...libraryCopy[locale], locale };
}
