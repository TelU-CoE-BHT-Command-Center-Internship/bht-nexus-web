import { officialKpiEmptyCopy } from "@/components/workspace/official-kpi";
import type { NexusOfficialSourceMetadataItem } from "@/components/workspace/official-source-metadata";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import type { AcademicSummary } from "@/lib/api-house-records";
import {
  kmIndicator,
  type NexusKmIndicator,
} from "@/shared/content/nexus-km-indicators";
import type { NexusMemberId } from "@/shared/members/member-identity";
import {
  type MetadataCompletionFieldKey,
  type MetadataCompletionProposal,
  type MetadataCompletionResolutions,
  metadataCompletionAvailabilityLabel,
} from "@/shared/metadata-completion/metadata-completion-model";
import { metadataCompletionText } from "@/shared/metadata-completion/metadata-completion-text";
import type { AcademicText } from "@/shared/official-records/academic-text";
import { academicText } from "@/shared/official-records/academic-text";
import type { OfficialRecordQuality } from "@/shared/official-records/official-records-text";

export type AcademicActivity = AcademicSummary["activityType"];

type AcademicQuality = OfficialRecordQuality;

export type AcademicCompletionFieldKey = MetadataCompletionFieldKey;

export type AcademicProposal = MetadataCompletionProposal;

type AcademicMentor = {
  id: string;
  initials: string;
  memberId?: NexusMemberId;
  name: string;
};

type AcademicProvenance = {
  capturedAt: string;
  identifier: string;
  note?: string;
  source: string;
};

type AcademicKmLink = {
  indicator: NexusKmIndicator;
  note: string;
};

/**
 * Internal evidence exists but its URL must not be published; this differs from evidence that was
 * never recorded.
 */
type AcademicEvidenceStatus = "internal" | "public" | "unrecorded";

export type OfficialAcademicRecord = {
  activity: AcademicActivity;
  /** Only relevant for internships. */
  duration?: string;
  /** KM evaluation period, not the year of the activity. */
  evaluationPeriod: string;
  evidenceNote: string;
  evidenceStatus: AcademicEvidenceStatus;
  evidenceUrl?: string;
  id: string;
  kmLinks: AcademicKmLink[];
  kpiResolutionStatus?: "not_applicable" | "resolved" | "undetermined";
  mentors: AcademicMentor[];
  missingFields: AcademicCompletionFieldKey[];
  /** Empty fields that may be completed but do not make the record incomplete. */
  optionalFields: AcademicCompletionFieldKey[];
  /** Neutral marker; the server provides the student identity according to access rights. */
  participantCode: string;
  programStudy?: string;
  provenance: AcademicProvenance[];
  publicId: string;
  /**
   * Quarter of the achievement per reporter or auditor (1-4). Used only when the record has no
   * business date; the date wins.
   */
  reportedQuarter?: 1 | 2 | 3 | 4;
  /** Where the quarter value was reported from, for example a workbook cell or a correction. */
  reportedQuarterSource?: string;
  quality: AcademicQuality;
  resolvedMetadata?: MetadataCompletionResolutions;
  review: {
    candidateId: string;
    decision: string;
    note: string;
    reviewedAt: string;
    reviewer: string;
  };
  /** Type-specific metadata from the submission that the canonical fields above do not cover. */
  sourceMetadata?: NexusOfficialSourceMetadataItem[];
  title: string;
  updatedAt: string;
  /** `undefined` when the source did not record the year. */
  year?: number;
};

/**
 * Academic record as its page shows it. A record read from the server has no review decision yet,
 * so that part may be empty.
 */
export type NexusAcademicView = Omit<OfficialAcademicRecord, "review"> & {
  /** `false` when the server list does not include participants. */
  mentorsKnown?: boolean;
  review?: OfficialAcademicRecord["review"];
};

export type NexusAcademicContent = {
  description: string;
  officialNote: string;
  title: string;
};

export function academicMentorNames(
  text: AcademicText,
  record: NexusAcademicView,
) {
  if (record.mentors.length === 0) {
    return record.mentorsKnown === false ? "" : text.pembimbingBelumTercatat;
  }
  return record.mentors.map((mentor) => mentor.name).join("; ");
}

export function academicEvidenceLabel(
  locale: Locale,
  record: NexusAcademicView,
) {
  const text = academicText(locale);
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

export function academicDisplayTitle(
  text: AcademicText,
  record: NexusAcademicView,
) {
  return (
    record.title ||
    fill(text.activityNamaKegiatanBelumTercatat, {
      activity: text.activities[record.activity],
    })
  );
}

export function academicKmLabel(locale: Locale, record: NexusAcademicView) {
  if (record.kmLinks.length === 0)
    return officialKpiEmptyCopy(locale, record.kpiResolutionStatus).label;
  return record.kmLinks.map((link) => link.indicator.id).join(", ");
}

export const academicIndicatorScope: readonly NexusKmIndicator[] = (
  ["KM-28", "KM-29", "KM-30", "KM-31", "KM-32"] as const
).map(kmIndicator);

/** Adapter boundary that a server service can replace without changing the page. */
export function getNexusAcademicContent(
  text: AcademicText,
): NexusAcademicContent {
  return {
    description: text.seluruhKegiatanAkademikResmiCoe,
    officialNote: text.daftarIniHanyaMemuatRekam,
    title: text.akademik,
  };
}
