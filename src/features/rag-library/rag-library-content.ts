import ragLibraryTexts from "@data/content/rag-library.json";
import type { NexusDocumentRecord } from "@/features/document-workspace/document-content";
import type { Locale } from "@/i18n/locales";

export type RagDocument = NexusDocumentRecord;

export type NexusRagLibraryContent = {
  columns: {
    document: string;
    owner: string;
    status: string;
    updatedAt: string;
  };
  description: string;
  fileErrorLabel: string;
  loadErrorTitle: string;
  locale: Locale;
  title: string;
  uploadLabel: string;
  uploadNote: string;
  uploadSuccessLabel: string;
};

// The words are in data/content/rag-library.json, one set per language with the same keys.
const libraryCopy: Record<
  Locale,
  Omit<NexusRagLibraryContent, "locale">
> = ragLibraryTexts;

export function getNexusRagLibraryContent(
  locale: Locale,
): NexusRagLibraryContent {
  return { ...libraryCopy[locale], locale };
}
