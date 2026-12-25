"use client";

import {
  AUDIT_REVIEW_DETAIL_CONCURRENCY,
  EARLIEST_RECORD_YEAR,
} from "@configs/limits";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  compareTimestamps,
  formatAuditTimestamp,
} from "@/components/workspace/workspace-format";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import {
  ApiRequestError,
  apiErrorKind,
  apiErrorMessage,
} from "@/lib/api-client";
import {
  decideReviewCase,
  getReviewCase,
  getReviewComparison,
  listAllReviewCases,
  type ReviewCaseDetail,
  type ReviewCaseRecord,
  type ReviewCaseStatus,
  type ReviewComparison,
  type ReviewDecisionKind,
  type ReviewKmResolution,
  type ReviewPromotionResult,
  submitReviewEdit,
} from "@/lib/api-reviews";
import { useLoadEffect } from "@/lib/use-load-effect";
import { nexusKmIndicators } from "@/shared/content/nexus-km-indicators";
import {
  isMetadataCompletionFieldKey,
  type MetadataCompletionResolution,
  type MetadataCompletionResolutions,
  metadataCompletionResolvedValue,
  normalizeMetadataCompletionResolution,
} from "@/shared/metadata-completion/metadata-completion-model";
import { toCompletionProposals } from "@/shared/metadata-completion/metadata-completion-proposals";
import { metadataCompletionText } from "@/shared/metadata-completion/metadata-completion-text";
import type {
  AuditDecisionKind,
  AuditKpiLink,
  AuditKpiResolution,
  AuditOfficialMatch,
  AuditReviewCategory,
  AuditReviewDecision,
  AuditReviewEvidence,
  AuditReviewField,
  AuditReviewHistory,
  AuditReviewRecord,
  AuditReviewSignal,
  AuditReviewStatus,
} from "@/shared/review-session/audit-review-content";
import {
  type ManualSubmissionDomain,
  manualSubmissionDefinitions,
  manualSubtype,
} from "@/shared/review-session/manual-submission-model";
import {
  type ManualSubmissionText,
  manualSubmissionText,
} from "@/shared/review-session/manual-submission-text";
import {
  type AuditCorrection,
  type AuditRuntimeState,
  initialAuditRuntimeState,
  type NexusRecordCapabilities,
  type NexusReviewActor,
  type NexusReviewCapabilities,
} from "@/shared/review-session/review-session";
import {
  type AuditReviewText,
  auditReviewText,
  localizePromotionBlockedReason,
} from "./audit-review-text";

/**
 * Translates server review cases to the Review workspace. The display only changes after the server
 * confirms an action, and parts the server has not recorded are never invented.
 */

type Payload = Record<string, unknown>;

type LoadState = "error" | "loading" | "ready";

type DetailEntry = {
  detail?: ReviewCaseDetail;
  errorMessage?: string;
  state: LoadState;
};

type ComparisonEntry = {
  comparison?: ReviewComparison;
  errorMessage?: string;
  state: LoadState;
};

const reviewStatuses: readonly ReviewCaseStatus[] = [
  "pending",
  "needs_revision",
  "approved",
  "rejected",
];

const statusFromServer: Record<ReviewCaseStatus, AuditReviewStatus> = {
  approved: "completed",
  needs_revision: "needs_fix",
  pending: "waiting",
  rejected: "completed",
};

const decisionKinds: Record<ReviewDecisionKind, AuditDecisionKind> = {
  approve: "approved_new",
  reject: "rejected",
  request_revision: "changes_requested",
};

type FieldSpec = Pick<AuditReviewField, "id" | "input" | "label">;

const earliestYearString = String(EARLIEST_RECORD_YEAR);

function publicationFieldsOf(
  labels: AuditReviewText["server"]["publicationFields"],
): readonly FieldSpec[] {
  return [
    {
      id: "title",
      input: { required: true, type: "text" },
      label: labels.title,
    },
    {
      id: "authors",
      input: { required: false, type: "textarea" },
      label: labels.authors,
    },
    {
      id: "venue",
      input: { required: false, type: "text" },
      label: labels.venue,
    },
    {
      id: "year",
      input: { min: earliestYearString, required: true, type: "number" },
      label: labels.year,
    },
    { id: "doi", input: { required: false, type: "text" }, label: labels.doi },
    {
      id: "quartile",
      input: {
        choices: ["Q1", "Q2", "Q3", "Q4"].map((value) => ({
          label: value,
          value,
        })),
        required: false,
        type: "select",
      },
      label: labels.quartile,
    },
    {
      id: "evidence_url",
      input: { required: false, type: "url" },
      label: labels.evidence_url,
    },
    {
      id: "evaluation_period",
      input: { required: false, type: "text" },
      label: labels.evaluation_period,
    },
    { id: "note", label: labels.note },
  ];
}

function activityFieldsOf(
  labels: AuditReviewText["server"]["activityFields"],
): readonly FieldSpec[] {
  return [
    {
      id: "title",
      input: { required: true, type: "text" },
      label: labels.title,
    },
    {
      id: "authors",
      input: { required: false, type: "textarea" },
      label: labels.authors,
    },
    {
      id: "year",
      input: { min: earliestYearString, required: true, type: "number" },
      label: labels.year,
    },
    {
      id: "evidence_url",
      input: { required: false, type: "url" },
      label: labels.evidence_url,
    },
    {
      id: "evaluation_period",
      input: { required: false, type: "text" },
      label: labels.evaluation_period,
    },
    { id: "note", label: labels.note },
  ];
}

function readText(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (Array.isArray(value)) {
    return value
      .flatMap((item) =>
        typeof item === "string" && item.trim() ? [item.trim()] : [],
      )
      .join("; ");
  }
  return "";
}

/** Only web addresses may become links; other values are shown as text. */
function webUrl(value: unknown): string | undefined {
  const candidate = readText(value);
  if (!candidate) return undefined;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

function people(value: unknown) {
  return readText(value)
    .split(";")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Candidate quartile: the Scimago table first, else the SINTA chip on the Scopus list with its
 * source named. "no-Q" means SINTA says the venue has no quartile.
 */
function quartileOf(payload: Payload, copy: AuditReviewText["server"]) {
  const quartile = readText(payload.quartile);
  if (quartile) return quartile;
  const reported = readText(payload.sinta_reported_quartile);
  if (/^Q[1-4]$/.test(reported)) {
    return fill(copy.quartileReported, { quartile: reported });
  }
  if (reported === "no-Q") return copy.quartileNoQ;
  return "";
}

/**
 * Evidence link: the submitter's input first, then the official page of the work found by the
 * collection source (for example a DOI address).
 */
function evidenceUrlOf(payload: Payload) {
  return (
    readText(payload.evidence_url) ||
    readText(payload.official_url) ||
    readText(payload.landing_url)
  );
}

/**
 * Submitter note and evaluation period exist only for manual submissions; collected candidates take
 * their period from the year or business date of the record.
 */
const manualOnlyFieldIds: ReadonlySet<string> = new Set([
  "evaluation_period",
  "note",
]);

/**
 * The KM suggestion of a journal article depends on journal type and quartile. When the source
 * gives neither, the system does not guess; the reviewer chooses.
 */
function kpiUnresolvedHintOf(
  target: string,
  payload: Payload,
  systemKmIndicators: readonly string[] | null | undefined,
  copy: AuditReviewText["server"],
) {
  if (target !== "publication" || (systemKmIndicators?.length ?? 0) > 0) {
    return undefined;
  }
  if (
    readText(payload.work_type) !== "journal_article" ||
    quartileOf(payload, copy)
  ) {
    return undefined;
  }
  return copy.kpiUnresolvedJournalHint;
}

/**
 * Candidate source. A collected candidate whose detail is not read yet follows the server default
 * (SINTA) until it is.
 */
function sourceOf(summary: ReviewCaseRecord, payload?: Payload) {
  if (summary.candidateType === "rag_extraction_candidate") {
    return "document" as const;
  }
  if (isCompletionPayload(payload)) return "manual" as const;
  const source = readText(payload?.source).toLowerCase();
  if (source === "manual") return "manual" as const;
  if (source === "google_scholar" || source === "scholar") {
    return "scholar" as const;
  }
  return "sinta" as const;
}

/**
 * Record types of manual submissions, shared by the submission form and the queue so names and
 * labels match what the submitter filled.
 */
function manualRecordType(
  payload: Payload | undefined,
  manualText: ManualSubmissionText,
) {
  const definitions = manualSubmissionDefinitions(manualText);
  const domain = readText(payload?.domain);
  if (!Object.hasOwn(definitions, domain)) return undefined;
  const definition = definitions[domain as ManualSubmissionDomain];
  const subtype = manualSubtype(
    manualText,
    domain as ManualSubmissionDomain,
    readText(payload?.record_type ?? payload?.work_type),
  );
  return subtype ? { definition, subtype } : undefined;
}

/** Submission fields already shown through the shared candidate fields. */
const manualFieldAliases: Record<string, string> = {
  activityYear: "year",
  creators: "authors",
  identifier: "doi",
  publicationYear: "year",
  registrationYear: "year",
};

/** Type-specific fields that have no shared candidate field. */
function manualDetailFields(
  payload: Payload,
  shownFieldIds: ReadonlySet<string>,
  manualText: ManualSubmissionText,
): AuditReviewField[] {
  const manual = manualRecordType(payload, manualText);
  if (!manual) return [];
  return manual.subtype.fields.flatMap((field) => {
    const value = readText(payload[field.key]);
    if (
      !value ||
      shownFieldIds.has(field.key) ||
      shownFieldIds.has(manualFieldAliases[field.key] ?? "")
    ) {
      return [];
    }
    return [
      {
        id: field.key,
        label: field.label,
        value:
          field.choices?.find((choice) => choice.value === value)?.label ??
          value,
      },
    ];
  });
}

/** Main party of a manual submission, following the primary field of its record type. */
function manualPrimaryPerson(
  payload: Payload,
  manualText: ManualSubmissionText,
) {
  const manual = manualRecordType(payload, manualText);
  const key =
    manual?.subtype.primaryFieldKey ?? manual?.definition.primaryFieldKey;
  return key && key !== "title" ? people(payload[key])[0] : undefined;
}

function categoryOf(
  target: string,
  manualText: ManualSubmissionText,
  payload?: Payload,
): AuditReviewCategory {
  const manual = manualRecordType(payload, manualText);
  if (manual) return manual.subtype.category ?? manual.definition.category;
  if (target === "publication") return "publication_conference";
  // A completion carries no domain; its official record names the type
  const domain = readText(payload?.domain) || target;
  const workType = readText(payload?.work_type ?? payload?.record_type);
  if (domain === "academic") return "academic_hr";
  if (
    domain === "intellectual-property" ||
    workType === "intellectual_property"
  )
    return "innovation_ip";
  if (domain === "contract" || workType === "research") {
    return "research_business";
  }
  if (workType === "community_service") return "community_service";
  return "activity_governance";
}

function typeLabelOf(
  target: string,
  payload: Payload | undefined,
  copy: AuditReviewText["server"],
  manualText: ManualSubmissionText,
) {
  const workType = readText(payload?.record_type ?? payload?.work_type);
  const fallback =
    workType && workType in copy.workTypeLabels
      ? copy.workTypeLabels[workType as keyof typeof copy.workTypeLabels]
      : undefined;
  return (
    manualRecordType(payload, manualText)?.subtype.typeLabel ??
    fallback ??
    copy.targetTypes[
      target in copy.targetTypes
        ? (target as keyof typeof copy.targetTypes)
        : "activity"
    ]
  );
}

function evidenceOf(
  payload: Payload,
  sourceLabel: string,
  labels: AuditReviewText["server"]["evidenceLabels"],
): AuditReviewEvidence[] {
  const evidence: AuditReviewEvidence[] = [];
  const evidenceUrl = readText(payload.evidence_url);
  if (evidenceUrl) {
    evidence.push({
      href: webUrl(evidenceUrl),
      id: "evidence-url",
      label: labels.submitted,
      reference: evidenceUrl,
      sourceLabel,
    });
  }
  const officialUrl =
    readText(payload.official_url) || readText(payload.landing_url);
  if (officialUrl && officialUrl !== evidenceUrl) {
    evidence.push({
      href: webUrl(officialUrl),
      id: "official-url",
      label: labels.official,
      reference: officialUrl,
      sourceLabel,
    });
  }
  const pdfUrl = readText(payload.pdf_url);
  if (pdfUrl) {
    evidence.push({
      href: webUrl(pdfUrl),
      id: "pdf-url",
      label: labels.pdf,
      reference: pdfUrl,
      sourceLabel,
    });
  }
  const sourceUrl = readText(payload.source_url);
  if (sourceUrl) {
    evidence.push({
      href: webUrl(sourceUrl),
      id: "source-url",
      label: labels.source,
      reference: sourceUrl,
      sourceLabel,
    });
  }
  const doi = readText(payload.doi);
  if (doi) {
    evidence.push({
      href: webUrl(
        `https://doi.org/${doi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "")}`,
      ),
      id: "doi",
      label: labels.doi,
      reference: doi,
      sourceLabel,
    });
  }
  return evidence;
}

function signalOf(
  detail: ReviewCaseDetail | undefined,
  payload: Payload | undefined,
  evidence: readonly AuditReviewEvidence[],
  signals: AuditReviewText["server"]["signals"],
): AuditReviewSignal {
  if (!payload) {
    return {
      primary: signals.notLoadedPrimary,
      secondary: signals.notLoadedSecondary,
      tone: "neutral",
    };
  }
  if (detail?.duplicateOfPublicId) {
    return {
      primary: signals.duplicatePrimary,
      secondary: signals.duplicateSecondary,
      tone: "danger",
    };
  }
  const doi = readText(payload.doi);
  if (doi) return { primary: signals.doiPrimary, secondary: doi, tone: "info" };
  if (evidence.length === 0) {
    return {
      primary: signals.noEvidencePrimary,
      secondary: signals.noEvidenceSecondary,
      tone: "waiting",
    };
  }
  return {
    primary: signals.evidenceRecordedPrimary,
    secondary: signals.evidenceRecordedSecondary,
    tone: "neutral",
  };
}

function sortedByTime<T>(items: readonly T[], time: (item: T) => string) {
  return items.toSorted((first, second) =>
    compareTimestamps(time(first), time(second)),
  );
}

/** Values before and after all edits of the candidate. */
function correctionOf(detail: ReviewCaseDetail): AuditCorrection | undefined {
  const edits = sortedByTime(detail.edits, (edit) => edit.editedAt);
  if (edits.length === 0) return undefined;
  const fieldIds = Array.from(
    new Set(edits.flatMap((edit) => edit.changedFields)),
  );
  return {
    after: Object.fromEntries(
      fieldIds.map((fieldId) => [fieldId, readText(detail.payload[fieldId])]),
    ),
    before: Object.fromEntries(
      fieldIds.map((fieldId) => {
        const firstEdit = edits.find((edit) =>
          edit.changedFields.includes(fieldId),
        );
        return [fieldId, readText(firstEdit?.previousValueJson[fieldId])];
      }),
    ),
    evidenceNote: edits.at(-1)?.reason ?? "",
    fieldIds,
    version: edits.length + 1,
  };
}

function matchesOf(
  comparison: ReviewComparison | undefined,
  copy: AuditReviewText["server"],
): AuditOfficialMatch[] {
  if (!comparison) return [];
  const candidateTitle = comparison.candidate.title.trim();
  const candidateDoi = comparison.candidate.identifier?.trim() ?? "";
  const compare = (candidateValue: string, officialValue: string) => {
    if (!candidateValue) {
      return {
        status: "missing" as const,
        statusLabel: copy.comparisonLabels.missing,
      };
    }
    return candidateValue.toLowerCase() === officialValue.toLowerCase()
      ? {
          status: "same" as const,
          statusLabel: copy.comparisonLabels.same,
        }
      : {
          status: "different" as const,
          statusLabel: copy.comparisonLabels.different,
        };
  };

  return comparison.matches.map((match) => {
    const sameIdentifier = match.matchFields.includes("doi");
    const officialDoi = match.identifier?.trim() ?? "";
    return {
      comparisons: [
        {
          candidateValue: candidateTitle,
          fieldId: "title",
          label: copy.comparisonLabels.title,
          officialValue: match.title,
          ...compare(candidateTitle, match.title),
        },
        {
          candidateValue: candidateDoi,
          fieldId: "doi",
          label: copy.comparisonLabels.doi,
          officialValue: officialDoi || copy.comparisonLabels.notRecorded,
          ...compare(candidateDoi, officialDoi),
        },
      ],
      id: match.publicId,
      score: Math.round(match.similarity * 100),
      title: match.title,
      verdict: sameIdentifier
        ? ("same_identifier" as const)
        : ("strong" as const),
      verdictLabel: sameIdentifier
        ? copy.verdicts.doiIdentical
        : copy.verdicts.titleIdentical,
    };
  });
}

type RecordContext = {
  actorLabel: (publicId: string) => string;
  comparison?: ReviewComparison;
  locale: Locale;
  manualText: ManualSubmissionText;
  promotion?: ReviewPromotionResult;
  text: AuditReviewText;
};

function promotionNote(
  promotion: ReviewPromotionResult | undefined,
  targetEntityPublicId: string | null | undefined,
  notes: AuditReviewText["server"]["promotionNotes"],
) {
  if (promotion === undefined) {
    return targetEntityPublicId ? notes.reflectedBelow : notes.recordedOfficial;
  }
  if (promotion === null) {
    return notes.blockedMetadata;
  }
  return promotion.created ? notes.createdOfficial : notes.linkedExisting;
}

/** A server KM indicator suggestion becomes a KM link the KM dictionary knows. */
function kmLinksOf(
  codes: readonly string[] | null | undefined,
  defaultRule: string,
): AuditKpiLink[] {
  return (codes ?? []).flatMap((code) => {
    const indicator = nexusKmIndicators.find((item) => item.id === code);
    return indicator
      ? [
          {
            evidenceRule: defaultRule,
            indicator,
          },
        ]
      : [];
  });
}

/** KM decision stored on the server, in the shape of the Review workspace. */
function kpiResolutionOf(
  resolution: ReviewKmResolution | null | undefined,
  systemLinks: readonly AuditKpiLink[],
  defaultRule: string,
): AuditKpiResolution | undefined {
  if (!resolution) return undefined;
  return {
    indicatorIds:
      resolution.status === "confirmed"
        ? systemLinks.map((link) => link.indicator.id)
        : resolution.status === "changed"
          ? kmLinksOf(resolution.indicators, defaultRule).map(
              (link) => link.indicator.id,
            )
          : [],
    status: resolution.status,
  };
}

/** A completion request names an official record and proposes values for it. */
function isCompletionPayload(payload: Payload | undefined): boolean {
  return Boolean(
    readText(payload?.targetEntityPublicId) &&
      payload?.proposals &&
      typeof payload.proposals === "object",
  );
}

/** The parts of a review record that differ when it completes an official record. */
function completionRecordOf(
  payload: Payload,
  copy: AuditReviewText["server"],
  locale: Locale,
) {
  const text = metadataCompletionText(locale);
  const completionResolutions: MetadataCompletionResolutions = {};
  const fields: AuditReviewField[] = [];
  for (const [key, proposal] of Object.entries(
    payload.proposals as Record<string, Partial<MetadataCompletionResolution>>,
  )) {
    if (!isMetadataCompletionFieldKey(key)) continue;
    completionResolutions[key] = normalizeMetadataCompletionResolution(key, {
      reason: proposal.reason ?? "",
      status: proposal.status ?? "provided",
      value: proposal.value ?? "",
    });
    fields.push({
      id: key,
      label: text.fieldLabels[key],
      value: metadataCompletionResolvedValue(
        text,
        completionResolutions,
        key,
        "",
      ),
    });
  }
  const title = readText(payload.targetTitle) || copy.untitledCandidate;
  return {
    candidateKind: "metadata_completion" as const,
    completionResolutions,
    fields,
    matches: [
      {
        comparisons: fields.map((field) => ({
          candidateValue: field.value,
          fieldId: field.id,
          label: field.label,
          officialValue: copy.comparisonLabels.notRecorded,
          status: "different" as const,
          statusLabel: copy.comparisonLabels.different,
        })),
        id: readText(payload.targetEntityPublicId),
        score: 100,
        title,
        verdict: "same_identifier" as const,
        verdictLabel: copy.completionSubtitle,
      },
    ],
    matchingStatus: "not_required" as const,
    matchingVersion: undefined,
    subtitle: copy.completionSubtitle,
    title,
  };
}

export function reviewRecordFromServer(
  summary: ReviewCaseRecord,
  detail: ReviewCaseDetail | undefined,
  context: RecordContext,
): AuditReviewRecord {
  const copy = context.text.server;
  const intl = INTL_LOCALE[context.locale];
  const knownPayload = detail?.payload ?? summary.payload;
  const payload = knownPayload ?? {};
  const target = summary.targetEntityType;
  const source = sourceOf(summary, knownPayload);
  const sourceLabel = copy.sourceLabels[source];
  const category = categoryOf(target, context.manualText, knownPayload);
  const specs = (
    target === "publication"
      ? publicationFieldsOf(copy.publicationFields)
      : activityFieldsOf(copy.activityFields)
  ).filter((spec) => source === "manual" || !manualOnlyFieldIds.has(spec.id));
  // A quartile that is only reported by a source is text, which the choice list cannot hold
  const reportedQuartileOnly =
    !readText(payload.quartile) && quartileOf(payload, copy) !== "";
  const sharedFields: AuditReviewField[] = specs.map((spec) => ({
    ...spec,
    ...(spec.id === "quartile" && reportedQuartileOnly
      ? { input: undefined }
      : {}),
    value:
      spec.id === "title"
        ? readText(
            payload.title ??
              payload.name ??
              payload.activity_title ??
              payload.activityTitle ??
              payload.contract_title ??
              payload.proposal_title ??
              payload.ip_title ??
              payload.subject,
          )
        : spec.id === "quartile"
          ? quartileOf(payload, copy)
          : spec.id === "evidence_url"
            ? evidenceUrlOf(payload)
            : readText(payload[spec.id]),
  }));
  const fields = [
    ...sharedFields,
    ...manualDetailFields(
      payload,
      new Set(sharedFields.map((field) => field.id)),
      context.manualText,
    ),
  ];
  const status = statusFromServer[detail?.status ?? summary.status];
  const title =
    fields.find((field) => field.id === "title" && field.value)?.value ||
    fields.find(
      (field) =>
        (field.id === "activity_title" ||
          field.id === "subject" ||
          field.id === "program") &&
        field.value,
    )?.value ||
    (knownPayload ? copy.untitledCandidate : copy.loadingDetailsTitle);
  const authors = people(payload.authors);
  const owner =
    readText(payload.owner_name) ||
    authors[0] ||
    manualPrimaryPerson(payload, context.manualText) ||
    copy.ownerNotRecorded;
  const evidence = evidenceOf(payload, sourceLabel, copy.evidenceLabels);
  const edits = sortedByTime(detail?.edits ?? [], (edit) => edit.editedAt);
  const decisions = sortedByTime(
    detail?.decisions ?? [],
    (decision) => decision.decidedAt,
  );
  const versionAt = (instant: string) =>
    1 +
    edits.filter((edit) => compareTimestamps(edit.editedAt, instant) <= 0)
      .length;
  const history: AuditReviewHistory[] = sortedByTime(
    [
      {
        actor: copy.sourceSubmitters[source],
        id: `${summary.publicId}-submitted`,
        kind: "submitted" as const,
        label: copy.submittedHistoryLabel,
        occurredAt: summary.createdAt,
        version: 1,
      },
      ...edits.map((edit, index) => ({
        actor: context.actorLabel(edit.editedByPublicId),
        actorId: edit.editedByPublicId,
        changes: edit.changedFields.map((fieldId) => ({
          after: readText(edit.nextValueJson[fieldId]),
          before: readText(edit.previousValueJson[fieldId]),
          fieldId,
        })),
        id: edit.publicId,
        kind: "correction_submitted" as const,
        label: fill(copy.versionSavedHistoryLabel, {
          version: (index + 2).toLocaleString(intl),
        }),
        note: edit.reason ?? undefined,
        occurredAt: edit.editedAt,
        version: index + 2,
      })),
      ...decisions.map((decision) => ({
        actor: context.actorLabel(decision.decidedByPublicId),
        actorId: decision.decidedByPublicId,
        decisionKind: decisionKinds[decision.decision],
        id: decision.publicId,
        kind: "decision" as const,
        label: copy.decisionLabels[decision.decision],
        note: decision.reason ?? undefined,
        occurredAt: decision.decidedAt,
        version: versionAt(decision.decidedAt),
      })),
    ],
    (entry) => entry.occurredAt,
  );
  const finalDecision =
    status === "completed"
      ? decisions.findLast(
          (decision) =>
            decision.decision ===
            (detail?.status === "rejected" ? "reject" : "approve"),
        )
      : undefined;
  const systemKmLinks = kmLinksOf(
    detail?.promotion?.systemKmIndicators,
    copy.kmDefaultRule,
  );
  const decision: AuditReviewDecision | undefined = finalDecision
    ? {
        actor: context.actorLabel(finalDecision.decidedByPublicId),
        actorId: finalDecision.decidedByPublicId,
        appliedNote:
          finalDecision.decision === "approve"
            ? promotionNote(
                context.promotion,
                detail?.targetEntityPublicId,
                copy.promotionNotes,
              )
            : undefined,
        kind: decisionKinds[finalDecision.decision],
        label: copy.decisionLabels[finalDecision.decision],
        kpiResolution: kpiResolutionOf(
          finalDecision.kmResolution,
          systemKmLinks,
          copy.kmDefaultRule,
        ),
        note: finalDecision.reason ?? "",
        occurredAt: finalDecision.decidedAt,
        targetRecordId:
          context.promotion?.targetEntityPublicId ??
          detail?.targetEntityPublicId ??
          undefined,
      }
    : undefined;
  const revisionRequest =
    status === "needs_fix"
      ? decisions.findLast((entry) => entry.decision === "request_revision")
      : undefined;
  const version = edits.length + 1;
  const completion = isCompletionPayload(knownPayload)
    ? completionRecordOf(payload, copy, context.locale)
    : undefined;
  const editableFieldIds = (
    completion?.fields ?? fields.filter((field) => field.input)
  ).map((field) => field.id);
  const requestedFieldIds = editableFieldIds.filter((id) =>
    revisionRequest?.revisionFields?.includes(id),
  );
  const subtitle = [
    authors.length > 1
      ? fill(copy.authorsEtAl, { first: authors[0] })
      : authors[0],
    readText(payload.venue),
    readText(payload.year),
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    candidateKind: "new_record",
    category,
    categoryLabel: copy.categoryLabels[category],
    decision,
    discoveredAt: summary.createdAt,
    discoveredAtLabel: formatAuditTimestamp(summary.createdAt, context.locale),
    evaluationPeriodLabel:
      readText(payload.evaluation_period) ||
      (source !== "manual" && readText(payload.year)
        ? fill(copy.periodFromYear, {
            kind:
              target === "publication"
                ? copy.periodKindPublish
                : copy.periodKindActivity,
            year: readText(payload.year),
          })
        : undefined),
    evidence,
    fields,
    fixRequest: revisionRequest
      ? {
          // A decision without stored fields offers them all
          fieldIds:
            requestedFieldIds.length > 0 ? requestedFieldIds : editableFieldIds,
          reason: revisionRequest.reason ?? copy.fixNoReason,
        }
      : undefined,
    history,
    id: summary.publicId,
    kpiLinks: systemKmLinks,
    kpiLinksSuggested: systemKmLinks.length > 0 || undefined,
    kpiUnresolvedHint: detail
      ? kpiUnresolvedHintOf(
          target,
          payload,
          detail.promotion?.systemKmIndicators,
          copy,
        )
      : undefined,
    matches: matchesOf(context.comparison, copy),
    matchingStatus: context.comparison ? "current" : "pending",
    matchingVersion: version,
    owner,
    primaryPerson: owner,
    promotionBlockedReason:
      detail?.promotion?.promotable === false
        ? (detail.promotion.reason ?? copy.promotionIncompleteReason)
        : undefined,
    provenance: {
      sourceKey:
        readText(payload.external_id) ||
        readText(payload.receipt_number) ||
        undefined,
    },
    signal: signalOf(detail, knownPayload, evidence, copy.signals),
    source,
    sourceLabel,
    status,
    statusLabel: copy.statusLabels[status],
    submittedBy: copy.sourceSubmitters[source],
    subtitle: knownPayload
      ? subtitle || sourceLabel
      : copy.loadingDetailsSubtitle,
    title,
    typeLabel: typeLabelOf(target, knownPayload, copy, context.manualText),
    version,
    ...completion,
  };
}

function runtimeFromServer(
  record: AuditReviewRecord,
  detail: ReviewCaseDetail | undefined,
  actorLabel: RecordContext["actorLabel"],
): AuditRuntimeState {
  const latestEdit = detail
    ? sortedByTime(detail.edits, (edit) => edit.editedAt).at(-1)
    : undefined;
  return {
    ...initialAuditRuntimeState(record),
    correction: detail ? correctionOf(detail) : undefined,
    latestSubmittedBy: latestEdit
      ? actorLabel(latestEdit.editedByPublicId)
      : record.submittedBy,
    latestSubmittedByActorId: latestEdit?.editedByPublicId,
  };
}

/**
 * Capabilities on one case. The server rejects a decision from the creator of the collection job
 * and a second decision from the same account; both are explained from the server answer.
 */
export function serverReviewCapabilities(
  capabilities: NexusReviewCapabilities,
  state: AuditRuntimeState,
): NexusRecordCapabilities {
  const canReview = capabilities.canReview && state.status === "waiting";
  return {
    canApprove: canReview,
    canReject: canReview,
    canRequestChanges: canReview,
    canReview,
    canSubmitCorrection:
      capabilities.canSubmitCorrection && state.status === "needs_fix",
    reviewBlockReason: capabilities.canReview ? undefined : "not_authorized",
    selfReview: false,
  };
}

/**
 * Linking to an official record is an approval that names the target record, so the server links
 * the candidate to it instead of creating a new one.
 */
export function serverDecisionFor(
  kind: AuditDecisionKind,
  target?: AuditOfficialMatch,
): { decision: ReviewDecisionKind; linkTargetPublicId?: string } | undefined {
  if (kind === "approved_new" || kind === "approved_completion") {
    return { decision: "approve" };
  }
  if (kind === "merged") {
    return target
      ? { decision: "approve", linkTargetPublicId: target.id }
      : undefined;
  }
  if (kind === "changes_requested") return { decision: "request_revision" };
  if (kind === "rejected") return { decision: "reject" };
  return undefined;
}

/** Reason of a correction request and the fields the reviewer chose. */
export function revisionReason(
  note: string,
  fieldLabels: readonly string[],
  template: string,
) {
  return fieldLabels.length > 0
    ? fill(template, { fields: fieldLabels.join(", "), note })
    : note;
}

/**
 * Field change for the server. The original value type is kept: a list stays a list (separated by
 * semicolons) and a number stays a number.
 */
export function candidateFieldChanges(
  payload: Payload,
  record: AuditReviewRecord,
  values: Record<string, string>,
): Record<string, unknown> {
  const changes: Record<string, unknown> = {};
  for (const field of record.fields) {
    if (!field.input || values[field.id] === undefined) continue;
    const next = values[field.id].trim();
    if (next === field.value) continue;
    const original = payload[field.id];
    if (Array.isArray(original)) {
      changes[field.id] = people(next);
    } else if (field.input.type === "number" || typeof original === "number") {
      const number = Number(next);
      changes[field.id] =
        next === "" ? null : Number.isFinite(number) ? number : next;
    } else {
      changes[field.id] = next === "" ? null : next;
    }
  }
  return changes;
}

function reviewActionError(
  error: unknown,
  action: "correction" | "decision",
  errors: AuditReviewText["server"]["errors"],
  locale: Locale,
) {
  if (error instanceof ApiRequestError) {
    if (error.status === 403 && /milik sendiri/i.test(error.message)) {
      return action === "decision"
        ? errors.selfSubmittedDecision
        : errors.selfSubmittedCorrection;
    }
    if (
      error.status === 409 &&
      /sudah memberikan keputusan/i.test(error.message)
    ) {
      return errors.duplicateDecision;
    }
    if (error.status === 409 && /DOI kandidat berbeda/i.test(error.message)) {
      return errors.doiMismatch;
    }
    if (
      error.status === 409 &&
      /judul dan tahun yang sama/i.test(error.message)
    ) {
      return errors.sameTitleDifferentDoi;
    }
    if (error.status === 404 && /rekam publikasi tujuan/i.test(error.message)) {
      return errors.targetMissing;
    }
    if (error.status === 409 || error.status === 404) {
      return errors.statusChanged;
    }
  }
  return localizePromotionBlockedReason(
    apiErrorMessage(
      error,
      action === "decision"
        ? errors.saveDecisionFailed
        : errors.saveCorrectionFailed,
      locale,
    ),
    auditReviewText(locale).decision.decideForm,
  );
}

/** Review queue from the server, including detail, comparison and actions. */
export function useNexusReviewQueue(viewer: NexusReviewActor) {
  const locale = useLocale();
  const auditText = auditReviewText(locale);
  const manualText = manualSubmissionText(locale);
  const { errors, correctionErrors } = auditText.server;

  const [summaries, setSummaries] = useState<ReviewCaseRecord[]>([]);
  const [queueState, setQueueState] = useState<LoadState>("loading");
  const [queueError, setQueueError] = useState<string>();
  const [loadedAt, setLoadedAt] = useState<Date>();
  const [details, setDetails] = useState<Record<string, DetailEntry>>({});
  const [comparisons, setComparisons] = useState<
    Record<string, ComparisonEntry>
  >({});
  const [promotions, setPromotions] = useState<
    Record<string, ReviewPromotionResult>
  >({});
  const generation = useRef(0);
  const requestedDetails = useRef(new Set<string>());
  const requestedComparisons = useRef(new Set<string>());

  const loadDetails = useCallback(
    async (ids: readonly string[], forGeneration: number) => {
      const pending = ids.filter((id) => !requestedDetails.current.has(id));
      if (pending.length === 0) return;
      for (const id of pending) requestedDetails.current.add(id);
      setDetails((current) => ({
        ...current,
        ...Object.fromEntries(
          pending.map((id) => [
            id,
            { ...current[id], state: "loading" as const },
          ]),
        ),
      }));
      let cursor = 0;
      const worker = async () => {
        while (cursor < pending.length) {
          const id = pending[cursor];
          cursor += 1;
          try {
            const detail = await getReviewCase(id);
            if (forGeneration !== generation.current) return;
            setDetails((current) => ({
              ...current,
              [id]: { detail, state: "ready" },
            }));
          } catch (error) {
            if (forGeneration !== generation.current) return;
            requestedDetails.current.delete(id);
            setDetails((current) => ({
              ...current,
              [id]: {
                ...current[id],
                errorMessage: apiErrorMessage(
                  error,
                  errors.detailLoadFailed,
                  locale,
                ),
                state: "error",
              },
            }));
          }
        }
      };
      await Promise.all(
        Array.from(
          { length: Math.min(AUDIT_REVIEW_DETAIL_CONCURRENCY, pending.length) },
          worker,
        ),
      );
    },
    [errors.detailLoadFailed, locale],
  );

  const load = useCallback(() => {
    const current = ++generation.current;
    requestedDetails.current = new Set();
    requestedComparisons.current = new Set();
    // The cache is cleared at the start, not when the list arrives, so detail requested while the
    // list loads is not erased.
    setDetails({});
    setComparisons({});
    setQueueState("loading");
    setQueueError(undefined);
    Promise.all(reviewStatuses.map((status) => listAllReviewCases(status)))
      .then((lists) => {
        if (current !== generation.current) return;
        const cases = lists
          .flat()
          .toSorted((first, second) =>
            compareTimestamps(first.createdAt, second.createdAt, "descending"),
          );
        setSummaries(cases);
        setLoadedAt(new Date());
        setQueueState("ready");
      })
      .catch((error: unknown) => {
        if (current !== generation.current) return;
        setQueueError(apiErrorMessage(error, errors.queueLoadFailed, locale));
        setQueueState("error");
      });
  }, [errors.queueLoadFailed, locale]);

  useLoadEffect(load);

  const ensureDetails = useCallback(
    (ids: readonly string[]) => {
      void loadDetails(ids, generation.current);
    },
    [loadDetails],
  );

  const loadComparison = useCallback(
    (id: string, force = false) => {
      if (!force && requestedComparisons.current.has(id)) return;
      requestedComparisons.current.add(id);
      const forGeneration = generation.current;
      setComparisons((current) => ({
        ...current,
        [id]: { ...current[id], state: "loading" },
      }));
      getReviewComparison(id)
        .then((comparison) => {
          if (forGeneration !== generation.current) return;
          setComparisons((current) => ({
            ...current,
            [id]: { comparison, state: "ready" },
          }));
        })
        .catch((error: unknown) => {
          if (forGeneration !== generation.current) return;
          requestedComparisons.current.delete(id);
          setComparisons((current) => ({
            ...current,
            [id]: {
              errorMessage: apiErrorMessage(
                error,
                errors.comparisonLoadFailed,
                locale,
              ),
              state: "error",
            },
          }));
        });
    },
    [errors.comparisonLoadFailed, locale],
  );

  const applyDetail = useCallback((id: string, detail: ReviewCaseDetail) => {
    setDetails((current) => ({ ...current, [id]: { detail, state: "ready" } }));
    setSummaries((current) =>
      current.map((reviewCase) =>
        reviewCase.publicId === id
          ? { ...reviewCase, status: detail.status }
          : reviewCase,
      ),
    );
  }, []);

  const refreshCase = useCallback(
    async (id: string) => {
      try {
        applyDetail(id, await getReviewCase(id));
      } catch {
        // The old detail stays visible; the next action reads the server again.
      }
    },
    [applyDetail],
  );

  const decide = useCallback(
    async (
      id: string,
      input: {
        decision: ReviewDecisionKind;
        kmResolution?: ReviewKmResolution;
        linkTargetPublicId?: string;
        reason: string;
        revisionFields?: string[];
      },
    ): Promise<string | undefined> => {
      try {
        const result = await decideReviewCase(id, input);
        if (input.decision === "approve") {
          setPromotions((current) => ({
            ...current,
            [id]: result.promotion ?? null,
          }));
        }
        await refreshCase(id);
        return undefined;
      } catch (error) {
        const kind = apiErrorKind(error);
        if (kind === "conflict" || kind === "not-found") {
          await refreshCase(id);
        }
        return reviewActionError(error, "decision", errors, locale);
      }
    },
    [errors, locale, refreshCase],
  );

  /**
   * Approval of one case of a batch. A case with the DOI of an official record is linked to that
   * record; any other resemblance is left for a person to decide.
   */
  const approveInBatch = useCallback(
    async (id: string, reason: string): Promise<string | undefined> => {
      try {
        const { matches } = await getReviewComparison(id);
        const sameDoi = matches.find((match) =>
          match.matchFields.includes("doi"),
        );
        if (matches.length > 0 && !sameDoi) return errors.similarOfficialRecord;
        return await decide(id, {
          decision: "approve",
          linkTargetPublicId: sameDoi?.publicId,
          reason,
        });
      } catch (error) {
        return reviewActionError(error, "decision", errors, locale);
      }
    },
    [decide, errors, locale],
  );

  const actorLabel = useCallback(
    (publicId: string) =>
      publicId === viewer.id
        ? `${viewer.name} · ${viewer.roleLabel}`
        : fill(auditText.server.otherAccountLabel, {
            id: publicId.slice(0, 8),
          }),
    [
      auditText.server.otherAccountLabel,
      viewer.id,
      viewer.name,
      viewer.roleLabel,
    ],
  );

  const records = useMemo(
    () =>
      summaries.map((summary) =>
        reviewRecordFromServer(summary, details[summary.publicId]?.detail, {
          actorLabel,
          comparison: comparisons[summary.publicId]?.comparison,
          locale,
          manualText,
          promotion: Object.hasOwn(promotions, summary.publicId)
            ? promotions[summary.publicId]
            : undefined,
          text: auditText,
        }),
      ),
    [
      actorLabel,
      auditText,
      comparisons,
      details,
      locale,
      manualText,
      promotions,
      summaries,
    ],
  );

  const runtime = useMemo(
    () =>
      Object.fromEntries(
        records.map((record) => [
          record.id,
          runtimeFromServer(record, details[record.id]?.detail, actorLabel),
        ]),
      ) as Record<string, AuditRuntimeState>,
    [actorLabel, details, records],
  );

  const correct = useCallback(
    async (
      record: AuditReviewRecord,
      values: Record<string, string>,
      evidenceNote: string,
      resolutions?: MetadataCompletionResolutions,
    ): Promise<string | undefined> => {
      const detail = details[record.id]?.detail;
      if (!detail) return correctionErrors.detailNotReady;
      const changes = resolutions
        ? { proposals: toCompletionProposals(resolutions) }
        : candidateFieldChanges(detail.payload, record, values);
      if (Object.keys(changes).length === 0) {
        return correctionErrors.noFieldChanged;
      }
      const reason = evidenceNote.trim();
      if (!reason) return correctionErrors.evidenceReasonRequired;
      try {
        applyDetail(
          record.id,
          await submitReviewEdit(record.id, changes, reason),
        );
        loadComparison(record.id, true);
        return undefined;
      } catch (error) {
        const kind = apiErrorKind(error);
        if (kind === "conflict" || kind === "not-found") {
          await refreshCase(record.id);
        }
        return reviewActionError(error, "correction", errors, locale);
      }
    },
    [
      applyDetail,
      correctionErrors.detailNotReady,
      correctionErrors.evidenceReasonRequired,
      correctionErrors.noFieldChanged,
      details,
      errors,
      loadComparison,
      locale,
      refreshCase,
    ],
  );

  return {
    approveInBatch,
    comparisons,
    correct,
    decide,
    details,
    ensureDetails,
    errorMessage: queueError,
    loadComparison,
    loadedAt,
    records,
    retry: load,
    runtime,
    state: queueState,
  };
}
