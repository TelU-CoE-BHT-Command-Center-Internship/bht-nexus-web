import extractionTexts from "@data/content/rag-extraction.json";
import type { AuditReviewCategory } from "@/features/audit-review/audit-review-content";
import type { Locale } from "@/i18n/locales";

export type ExtractionProfileDefinition = {
  category: AuditReviewCategory;
  categoryLabel: string;
  fieldIds: readonly string[];
  id: string;
  label: string;
  titleFieldId: string;
  typeLabel: string;
  version: string;
};

export type ExtractionFieldSource = {
  page: number;
  quote: string;
};

export type ExtractionFieldDecision = "accepted" | "pending" | "rejected";

export type ExtractionField = {
  decision: ExtractionFieldDecision;
  id: string;
  label: string;
  source: ExtractionFieldSource | null;
  value: string;
};

export type NexusRagExtractionContent = {
  acceptLabel: string;
  acceptedLabel: string;
  candidateOwner: string;
  candidatePrimaryParty: string;
  description: string;
  documentId: string;
  documentMeta: string;
  documentTitle: string;
  /** Identity of the extraction run; one run may form only one candidate. */
  extractionRunId: string;
  fields: ExtractionField[];
  fieldsTitle: string;
  locale: Locale;
  notFoundLabel: string;
  pageLabel: string;
  pendingDecisionLabel: string;
  profileLabel: string;
  profileOptions: ExtractionProfileDefinition[];
  rejectLabel: string;
  rejectedLabel: string;
  requestError?: string;
  reviewHref?: string;
  reviewUnavailableLabel: string;
  selectedProfileId: string;
  sendLabel: string;
  sourceLabel: string;
  title: string;
};

type RagExtractionTexts = (typeof extractionTexts)["id"];

// The words are in data/content/rag-extraction.json, one set per language with the same keys.
const pageCopy: Record<Locale, RagExtractionTexts> = extractionTexts;

export function getExtractionPageCopy(locale: Locale) {
  return pageCopy[locale];
}
