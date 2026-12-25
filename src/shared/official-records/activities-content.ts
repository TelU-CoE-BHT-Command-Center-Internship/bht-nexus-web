import { officialKpiEmptyCopy } from "@/components/workspace/official-kpi";
import type { NexusOfficialSourceMetadataItem } from "@/components/workspace/official-source-metadata";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import type { ActivityStatus } from "@/lib/api-activities";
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
  type ActivitiesText,
  activitiesText,
} from "@/shared/official-records/activities-text";
import type { OfficialRecordQuality } from "@/shared/official-records/official-records-text";

export type ActivityGroup =
  | "business"
  | "community_service"
  | "research_network";

export type ActivityKind =
  | "business_unit"
  | "community_development"
  | "community_services"
  | "conference_management"
  | "international_visit"
  | "invited_speaker"
  | "journal_management"
  | "non_research_contract"
  | "other"
  | "proposal_drtpm"
  | "proposal_sdgs";

type ActivityQuality = OfficialRecordQuality;
type ActivityEvidenceStatus = "internal" | "public" | "unrecorded";

export type ActivityCompletionFieldKey = MetadataCompletionFieldKey;
export type ActivityProposal = MetadataCompletionProposal;

type ActivityProvenance = {
  capturedAt: string;
  identifier: string;
  note?: string;
  source: string;
};

type ActivityKmLink = {
  indicator: NexusKmIndicator;
  note: string;
};

export type OfficialActivityRecord = {
  evaluationPeriod: string;
  eventDate?: string;
  evidenceNote: string;
  evidenceStatus: ActivityEvidenceStatus;
  evidenceUrl?: string;
  funding?: string;
  group: ActivityGroup;
  id: string;
  issn?: string;
  journalVolume?: string;
  kind: ActivityKind;
  kmLinks: ActivityKmLink[];
  kpiResolutionStatus?: "not_applicable" | "resolved" | "undetermined";
  location?: string;
  missingFields: ActivityCompletionFieldKey[];
  /** Empty fields that may be completed but do not make the record incomplete. */
  optionalFields: ActivityCompletionFieldKey[];
  organization?: string;
  ownerUnit: string;
  primaryParty: string;
  provenance: ActivityProvenance[];
  publicId: string;
  /**
   * Quarter of the achievement per reporter or auditor (1-4). Used only when the record has no
   * business date; the date wins.
   */
  reportedQuarter?: 1 | 2 | 3 | 4;
  /** Where the quarter value was reported from, for example a workbook cell or a correction. */
  reportedQuarterSource?: string;
  publicationFrequency?: string;
  quality: ActivityQuality;
  relatedMemberIds: string[];
  referenceNumber?: string;
  resolvedMetadata?: MetadataCompletionResolutions;
  review: {
    candidateId: string;
    decision: string;
    note: string;
    reviewedAt: string;
    reviewer: string;
  };
  role?: string;
  scheme?: string;
  /** Type-specific metadata from the submission that the canonical fields above do not cover. */
  sourceMetadata?: NexusOfficialSourceMetadataItem[];
  /** Submission date of a proposal; not the implementation date. */
  submittedOn?: string;
  targetGroup?: string;
  team?: string;
  /** Not held by the KM-20 and KM-21 worksheets. */
  title?: string;
  updatedAt: string;
};

/**
 * Activity record as the Activities & Community Service page shows it. A record read from the
 * server carries status, period and recording time but no review decision yet.
 */
export type NexusActivityView = Omit<OfficialActivityRecord, "review"> & {
  /** Implementation period, context when the type-specific field is empty. */
  periodLabel?: string;
  recordStatus: ActivityStatus;
  /** Time the official record was recorded, used when no update time exists. */
  recordedAt?: string;
  review?: OfficialActivityRecord["review"];
};

export type NexusActivitiesContent = {
  description: string;
  officialNote: string;
  title: string;
};

export function activityDisplayTitle(
  text: ActivitiesText,
  record: NexusActivityView,
) {
  if (record.title) return record.title;
  if (
    record.kind === "business_unit" ||
    record.kind === "community_development"
  ) {
    return `${text.kinds[record.kind]} · ${
      record.organization || record.primaryParty || text.pihakBelumTercatat
    }`;
  }
  return fill(text.kindJudulBelumTercatat, { kind: text.kinds[record.kind] });
}

export function activityEvidenceLabel(
  locale: Locale,
  record: NexusActivityView,
) {
  const text = activitiesText(locale);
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

export function activityKmLabel(locale: Locale, record: NexusActivityView) {
  if (record.kmLinks.length === 0)
    return officialKpiEmptyCopy(locale, record.kpiResolutionStatus).label;
  return record.kmLinks.map((link) => link.indicator.id).join(", ");
}

function formatActivityDate(locale: Locale, value: string) {
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00Z`));
}

export function activityContextLabel(
  locale: Locale,
  record: NexusActivityView,
) {
  return activityKindContextLabel(locale, record) || record.periodLabel || "";
}

function activityKindContextLabel(locale: Locale, record: NexusActivityView) {
  const text = activitiesText(locale);
  if (record.kind === "business_unit") {
    return [record.role, record.organization].filter(Boolean).join(" · ");
  }
  if (record.kind === "community_development") {
    return record.organization ?? text.komunitasBelumTercatat;
  }
  if (record.kind === "conference_management") {
    return [
      record.eventDate
        ? formatActivityDate(locale, record.eventDate)
        : undefined,
      record.location,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  if (record.kind === "journal_management") {
    return [record.journalVolume, record.issn].filter(Boolean).join(" · ");
  }
  return [record.scheme, record.targetGroup].filter(Boolean).join(" · ");
}

export const activityIndicatorScope: readonly NexusKmIndicator[] = (
  [
    "KM-9",
    "KM-10",
    "KM-20",
    "KM-21",
    "KM-22",
    "KM-23",
    "KM-24",
    "KM-25",
    "KM-26",
    "KM-27",
  ] as const
).map(kmIndicator);

/** Adapter boundary that a server response can replace without changing the page. */
export function getNexusActivitiesContent(
  text: ActivitiesText,
): NexusActivitiesContent {
  return {
    description: text.seluruhKeterlibatanBisnisKegiatanDan,
    officialNote: text.setiapIndikatorMempertahankanBidangKerjanya,
    title: text.kegiatanPengabdian,
  };
}
