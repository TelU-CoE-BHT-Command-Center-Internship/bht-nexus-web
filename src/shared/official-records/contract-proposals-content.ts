import type { NexusOfficialSourceMetadataItem } from "@/components/workspace/official-source-metadata";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import type { ContractProposalSummary } from "@/lib/api-house-records";
import {
  kmIndicator,
  type NexusKmIndicator,
} from "@/shared/content/nexus-km-indicators";
import {
  type MetadataCompletionFieldKey,
  type MetadataCompletionProposal,
  type MetadataCompletionResolutions,
  metadataCompletionAvailabilityLabel,
} from "@/shared/metadata-completion/metadata-completion-model";
import { metadataCompletionText } from "@/shared/metadata-completion/metadata-completion-text";
import {
  type ContractProposalsText,
  contractProposalsText,
} from "@/shared/official-records/contract-proposals-text";
import type { OfficialRecordQuality } from "@/shared/official-records/official-records-text";

export type ContractProposalGroup = ContractProposalSummary["group"];

export type ContractProposalKind = ContractProposalSummary["kind"];

type ContractProposalQuality = OfficialRecordQuality;
type ContractProposalEvidenceStatus = "internal" | "public" | "unrecorded";

export type ContractProposalCompletionFieldKey = MetadataCompletionFieldKey;
export type ContractProposalProposal = MetadataCompletionProposal;

type ContractProposalProvenance = {
  capturedAt: string;
  identifier: string;
  note?: string;
  source: string;
};

type ContractProposalKmLink = {
  indicator: NexusKmIndicator;
  note: string;
};

export type OfficialContractProposalRecord = {
  /** Funding in rupiah. */
  amount?: number;
  /** Not held by the business contract in the KM-19 source structure. */
  applicant?: string;
  contractEnd?: string;
  contractStart?: string;
  evaluationPeriod: string;
  evidenceNote: string;
  evidenceStatus: ContractProposalEvidenceStatus;
  evidenceUrl?: string;
  funder?: string;
  group: ContractProposalGroup;
  id: string;
  kind: ContractProposalKind;
  kmLinks: ContractProposalKmLink[];
  kpiResolutionStatus?: "not_applicable" | "resolved" | "undetermined";
  missingFields: ContractProposalCompletionFieldKey[];
  /** Empty fields that may be completed but do not make the record incomplete. */
  optionalFields: ContractProposalCompletionFieldKey[];
  ownerUnit: string;
  partner?: string;
  provenance: ContractProposalProvenance[];
  publicId: string;
  /**
   * Quarter of the achievement per reporter or auditor (1-4). Used only when the record has no
   * business date; the date wins.
   */
  reportedQuarter?: 1 | 2 | 3 | 4;
  /** Where the quarter value was reported from, for example a workbook cell or a correction. */
  reportedQuarterSource?: string;
  quality: ContractProposalQuality;
  relatedMemberIds: string[];
  referenceNumber?: string;
  recordStatus: ContractProposalSummary["recordStatus"];
  resolvedMetadata?: MetadataCompletionResolutions;
  review: {
    candidateId: string;
    decision: string;
    note: string;
    reviewedAt: string;
    reviewer: string;
  };
  scheme?: string;
  /** Type-specific metadata from the submission that the canonical fields above do not cover. */
  sourceMetadata?: NexusOfficialSourceMetadataItem[];
  /** Proposal submission date; differs from the contract start date. */
  submittedOn?: string;
  title: string;
  updatedAt: string;
};

/**
 * Contract or proposal record as its page shows it. A record read from the server has no review
 * decision yet, so that part may be empty.
 */
export type NexusContractProposalView = Omit<
  OfficialContractProposalRecord,
  "review"
> & {
  review?: OfficialContractProposalRecord["review"];
};

export type NexusContractProposalContent = {
  description: string;
  officialNote: string;
  title: string;
};

export function contractProposalDisplayTitle(
  text: ContractProposalsText,
  record: NexusContractProposalView,
) {
  return (
    record.title ||
    fill(text.kindJudulBelumTercatat, { kind: text.kinds[record.kind] })
  );
}

export function contractProposalEvidenceLabel(
  locale: Locale,
  record: NexusContractProposalView,
) {
  const text = contractProposalsText(locale);
  const availableLabel =
    record.evidenceStatus === "internal"
      ? text.tersimpanInternal
      : text.tautanTersedia;
  return metadataCompletionAvailabilityLabel(
    metadataCompletionText(locale),
    record.resolvedMetadata,
    "evidenceUrl",
    record.missingFields.includes("evidenceUrl"),
    availableLabel,
  );
}

export function contractProposalKmLabel(record: NexusContractProposalView) {
  return record.kmLinks.map((link) => link.indicator.id).join(", ");
}

export function contractProposalPrimaryParty(
  record: NexusContractProposalView,
) {
  return record.applicant || record.partner || record.ownerUnit;
}

export function formatContractProposalDate(locale: Locale, value?: string) {
  if (!value) return contractProposalsText(locale).belumTercatat;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00Z`));
}

export const contractProposalIndicatorScope: readonly NexusKmIndicator[] = (
  ["KM-17", "KM-18", "KM-19", "KM-37", "KM-38", "KM-39"] as const
).map(kmIndicator);

/** Adapter boundary that a server response can replace without changing the page. */
export function getNexusContractProposalContent(
  text: ContractProposalsText,
): NexusContractProposalContent {
  return {
    description: text.seluruhKontrakDanProposalResmi,
    officialNote: text.kontrakDanProposalTetapMenjadi,
    title: text.kontrakProposal,
  };
}
