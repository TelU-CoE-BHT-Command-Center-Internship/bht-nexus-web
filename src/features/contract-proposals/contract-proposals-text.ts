import contractProposalsTexts from "@data/content/contract-proposals.json";
import type { Locale } from "@/i18n/locales";

const texts: Record<Locale, (typeof contractProposalsTexts)["id"]> =
  contractProposalsTexts;

/** Words of this feature, from data/content/contract-proposals.json. */
export const contractProposalsText = (locale: Locale) => texts[locale];
export type ContractProposalsText = ReturnType<typeof contractProposalsText>;
