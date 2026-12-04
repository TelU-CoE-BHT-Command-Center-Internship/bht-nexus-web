import ragQaTexts from "@data/content/rag-qa.json";
import type { Locale } from "@/i18n/locales";

export type RagPassage = {
  id: string;
  page: number;
  quote: string;
};

export type RagSource = {
  documentTitle: string;
  id: string;
  passages: RagPassage[];
};

export type RagExchange = {
  answer: string;
  askedAt: string;
  askedAtLabel: string;
  citationCount: number;
  id: string;
  question: string;
  questionLanguageLabel: string;
  sources: RagSource[];
  supported: boolean;
};

type RagQaTexts = (typeof ragQaTexts)["id"];

export type NexusRagQaContent = RagQaTexts & {
  locale: Locale;
};

// The words are in data/content/rag-qa.json, one set per language with the same keys.
const copy: Record<Locale, RagQaTexts> = ragQaTexts;

export function getNexusRagQaContent(locale: Locale): NexusRagQaContent {
  return { ...copy[locale], locale };
}
