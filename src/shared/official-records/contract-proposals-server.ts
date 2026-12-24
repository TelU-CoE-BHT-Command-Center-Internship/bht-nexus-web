"use client";

import { useCallback } from "react";
import { formatAuditTimestamp } from "@/components/workspace/workspace-format";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import type {
  ContractProposalDetail,
  ContractProposalSummary,
} from "@/lib/api-house-records";
import { divideEmptyFields } from "@/shared/metadata-completion/metadata-completion-model";
import type {
  ContractProposalCompletionFieldKey,
  NexusContractProposalView,
} from "@/shared/official-records/contract-proposals-content";
import { contractProposalsText } from "@/shared/official-records/contract-proposals-text";
import { useNexusHouseCatalog } from "@/shared/official-records/house-records";
import { kmLinksFromCodes } from "@/shared/official-records/record-metadata";

/**
 * Translates server contracts and proposals to the page shape. The server provides group, type,
 * status, parties, scheme, funder, contract period, submission date and evidence link as separate
 * fields.
 */

const evidenceNoteKeys = {
  public: "dokumenSumberDapatDibukaMelalui",
  unrecorded: "sumberBelumMencatatTautanAtau",
} as const;

export function nexusContractProposalFromServer(
  locale: Locale,
  summary: ContractProposalSummary,
  detail?: ContractProposalDetail,
): NexusContractProposalView {
  const text = contractProposalsText(locale);
  const kind = summary.kind;
  const group = summary.group;
  const title = summary.title.trim();
  const applicant = summary.applicant ?? undefined;
  const scheme = summary.scheme ?? undefined;
  const funder = summary.funder ?? undefined;
  const contractStart = summary.contractStart ?? undefined;
  const contractEnd = summary.contractEnd ?? undefined;
  const evidenceUrl = summary.evidenceUrl ?? undefined;
  const evidenceStatus = evidenceUrl ? "public" : "unrecorded";
  const isBusiness = kind === "commercialization_business_contract";
  const emptyFields: ContractProposalCompletionFieldKey[] = [
    ...(title ? [] : (["title"] as const)),
    ...(!isBusiness && !applicant ? (["applicant"] as const) : []),
    ...(!isBusiness && !scheme ? (["scheme"] as const) : []),
    ...(group === "proposal" && !funder ? (["funder"] as const) : []),
    ...(isBusiness && !contractStart ? (["contractStart"] as const) : []),
    ...(isBusiness && !contractEnd ? (["contractEnd"] as const) : []),
    ...(evidenceStatus === "unrecorded" ? (["evidenceUrl"] as const) : []),
  ];
  const completeness = divideEmptyFields(emptyFields, summary.fieldResolutions);
  const optionalFields: ContractProposalCompletionFieldKey[] = [
    ...(summary.amount === null ? (["funding"] as const) : []),
    ...(summary.partner ? [] : (["partner"] as const)),
    ...(summary.referenceNumber ? [] : (["referenceNumber"] as const)),
  ];
  const businessDate =
    summary.group === "proposal" ? summary.submittedOn : summary.contractStart;
  const year = businessDate ? Number(businessDate.slice(0, 4)) : summary.year;

  return {
    amount: summary.amount ?? undefined,
    applicant,
    contractEnd,
    contractStart,
    evaluationPeriod: year && Number.isInteger(year) ? String(year) : "",
    evidenceNote: text[evidenceNoteKeys[evidenceStatus]],
    evidenceStatus,
    evidenceUrl,
    funder,
    group,
    id: summary.publicId,
    kind,
    kmLinks: kmLinksFromCodes(summary.kmIndicators),
    ...completeness,
    optionalFields: [...completeness.optionalFields, ...optionalFields],
    ownerUnit: summary.ownerUnit,
    partner: summary.partner ?? undefined,
    provenance: [],
    publicId: summary.publicId,
    reportedQuarter: summary.reportedQuarter ?? undefined,
    recordStatus: summary.recordStatus,
    referenceNumber: summary.referenceNumber ?? undefined,
    relatedMemberIds: (detail?.relatedMembers ?? []).map(
      (member) => member.memberPublicId,
    ),
    scheme,
    submittedOn: summary.submittedOn ?? undefined,
    title: summary.title,
    updatedAt: formatAuditTimestamp(
      summary.updatedAt ?? summary.createdAt,
      locale,
    ),
  };
}

export function useNexusContractProposalCatalog(memberPublicId?: string) {
  const locale = useLocale();
  const text = contractProposalsText(locale);
  const toView = useCallback(
    (summary: ContractProposalSummary) =>
      nexusContractProposalFromServer(locale, summary),
    [locale],
  );
  return useNexusHouseCatalog(
    "contracts-proposals",
    toView,
    text.kontrakDanProposalResmiBelum,
    memberPublicId,
  );
}
