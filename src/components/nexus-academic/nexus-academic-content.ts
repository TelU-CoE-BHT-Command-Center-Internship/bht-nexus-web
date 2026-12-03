import {
  kmIndicator,
  type NexusKmIndicator,
} from "@data/content/nexus-km-indicators";
import type { NexusMemberId } from "@/components/nexus-members/nexus-member-identity";
import {
  type MetadataCompletionFieldKey,
  type MetadataCompletionProposal,
  type MetadataCompletionResolutions,
  metadataCompletionAvailabilityLabel,
  metadataCompletionFieldLabels,
} from "@/components/nexus-metadata-completion/nexus-metadata-completion-model";
import { officialKpiEmptyCopy } from "@/components/nexus-workspace-ui/nexus-official-kpi";
import type { NexusOfficialSourceMetadataItem } from "@/components/nexus-workspace-ui/nexus-official-source-metadata";

type AcademicActivity =
  | "Bimbingan Doktor"
  | "Bimbingan Magister"
  | "Magang Mahasiswa"
  | "Kompetisi Mahasiswa"
  | "Riset Tugas Akhir"
  | "Kegiatan Akademik Lainnya";

type AcademicQuality = "Lengkap" | "Perlu dilengkapi";

export type AcademicCompletionFieldKey = MetadataCompletionFieldKey;

export const academicFieldLabels = metadataCompletionFieldLabels;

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
    decision:
      | "Dihubungkan ke rekam resmi"
      | "Disetujui sebagai data baru"
      | "Rekam resmi diperbarui"
      | "Pelengkapan metadata disetujui";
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

export function academicMentorNames(record: NexusAcademicView) {
  if (record.mentors.length === 0) {
    return record.mentorsKnown === false ? "" : "Pembimbing belum tercatat";
  }
  return record.mentors.map((mentor) => mentor.name).join("; ");
}

export function academicEvidenceLabel(record: NexusAcademicView) {
  const availableLabel =
    record.evidenceStatus === "internal"
      ? "Tersimpan internal"
      : "Tautan tersedia";
  return metadataCompletionAvailabilityLabel(
    record.resolvedMetadata,
    "evidenceUrl",
    record.missingFields.includes("evidenceUrl"),
    availableLabel,
  );
}

export function academicDisplayTitle(record: NexusAcademicView) {
  return record.title || `${record.activity} · nama kegiatan belum tercatat`;
}

export function academicKmLabel(record: NexusAcademicView) {
  if (record.kmLinks.length === 0)
    return officialKpiEmptyCopy(record.kpiResolutionStatus).label;
  return record.kmLinks.map((link) => link.indicator.id).join(", ");
}

export const academicIndicatorScope: readonly NexusKmIndicator[] = (
  ["KM-28", "KM-29", "KM-30", "KM-31", "KM-32"] as const
).map(kmIndicator);

/** Adapter boundary that a server service can replace without changing the page. */
export function getNexusAcademicContent(): NexusAcademicContent {
  return {
    description:
      "Seluruh kegiatan akademik resmi CoE BHT yang sudah lolos Tinjauan, mulai dari bimbingan doktor dan magister sampai magang mahasiswa, beserta pembimbing dan bukti kegiatannya.",
    officialNote:
      "Daftar ini hanya memuat rekam resmi. Kegiatan yang sama dengan beberapa pembimbing tetap satu rekam. Baris peserta magang menjadi bukti operasional; nilai KM-30 tetap ditetapkan sebagai kapasitas magang.",
    title: "Akademik",
  };
}
