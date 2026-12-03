import {
  kmIndicator,
  type NexusKmIndicator,
} from "@data/content/nexus-km-indicators";
import type { NexusMemberId } from "@/components/nexus-members/nexus-member-identity";
import {
  type MetadataCompletionFieldKey,
  type MetadataCompletionProposal,
  type MetadataCompletionResolutions,
  metadataCompletionFieldLabels,
} from "@/components/nexus-metadata-completion/nexus-metadata-completion-model";
import { officialKpiEmptyCopy } from "@/components/nexus-workspace-ui/nexus-official-kpi";

type IntellectualPropertyIndicatorId = "KM-15" | "KM-16";

type IntellectualPropertyProtection =
  | "Belum diklasifikasikan"
  | "Desain Industri"
  | "Hak Cipta"
  | "Merek"
  | "Paten";

type IntellectualPropertyQuality = "Lengkap" | "Perlu dilengkapi";

export type IntellectualPropertyCompletionFieldKey = MetadataCompletionFieldKey;

export const intellectualPropertyFieldLabels = metadataCompletionFieldLabels;

export type IntellectualPropertyProposal = MetadataCompletionProposal;

type IntellectualPropertyCreator = {
  id: string;
  initials: string;
  memberId?: NexusMemberId;
  name: string;
};

type IntellectualPropertyProvenance = {
  capturedAt: string;
  identifier: string;
  note?: string;
  source: string;
};

type IntellectualPropertyKmLink = {
  indicator: NexusKmIndicator;
  note: string;
};

type IntellectualPropertyDocumentAccess = "internal" | "public" | "unrecorded";

export type OfficialIntellectualProperty = {
  creators: IntellectualPropertyCreator[];
  documentAccess: IntellectualPropertyDocumentAccess;
  documentNote?: string;
  documentUrl?: string;
  /** KM evaluation period, not the submission year. */
  evaluationPeriod: string;
  filedOn?: string;
  id: string;
  kmLinks: IntellectualPropertyKmLink[];
  kpiResolutionStatus?: "not_applicable" | "resolved" | "undetermined";
  missingFields: IntellectualPropertyCompletionFieldKey[];
  protection: IntellectualPropertyProtection;
  provenance: IntellectualPropertyProvenance[];
  publicId: string;
  /**
   * Quarter of the achievement per reporter or auditor (1-4). Used only when the record has no
   * business date; the date wins.
   */
  reportedQuarter?: 1 | 2 | 3 | 4;
  /** Where the quarter value was reported from, for example a workbook cell or a correction. */
  reportedQuarterSource?: string;
  quality: IntellectualPropertyQuality;
  registrationNumber?: string;
  registry: string;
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
  title: string;
  updatedAt: string;
  /** `undefined` when the source did not record the submission year. */
  year?: number;
};

/**
 * Intellectual property record as its page shows it. A record read from the server has no review
 * decision yet, so that part may be empty.
 */
export type NexusIntellectualPropertyView = Omit<
  OfficialIntellectualProperty,
  "review"
> & {
  review?: OfficialIntellectualProperty["review"];
};

export type NexusIntellectualPropertyContent = {
  description: string;
  officialNote: string;
  title: string;
};

const kmLinkNotes: Record<IntellectualPropertyIndicatorId, string> = {
  "KM-15":
    "Pengajuan HKI tahun berjalan sampai pendaftaran ke Kemenkumham melalui klinik HKI, dihitung setelah memperoleh nomor registrasi.",
  "KM-16":
    "Pengajuan paten tahun berjalan sampai pendaftaran ke Kemenkumham, dihitung setelah memperoleh nomor registrasi.",
};

/**
 * The KM link is only made once the completion decision gives a clear protection type and a
 * registration number that really exists. An exception for the registration number still completes
 * the metadata but does not show the record meets the indicator evidence.
 */
export function normalizeProjectedIntellectualProperty<
  Record extends NexusIntellectualPropertyView,
>(record: Record): Record {
  if (record.kmLinks.length > 0) return record;
  if (
    record.protection === "Belum diklasifikasikan" ||
    !record.registrationNumber ||
    record.missingFields.includes("protectionType") ||
    record.missingFields.includes("registrationNumber")
  ) {
    return record;
  }

  const indicatorId: IntellectualPropertyIndicatorId =
    record.protection === "Paten" ? "KM-16" : "KM-15";
  return {
    ...record,
    kmLinks: [
      {
        indicator: kmIndicator(indicatorId),
        note: kmLinkNotes[indicatorId],
      },
    ],
  };
}

export function intellectualPropertyCreatorNames(
  record: NexusIntellectualPropertyView,
) {
  return record.creators.map((creator) => creator.name).join("; ");
}

export function intellectualPropertyKmLabel(
  record: NexusIntellectualPropertyView,
) {
  if (record.kmLinks.length === 0)
    return officialKpiEmptyCopy(record.kpiResolutionStatus).label;
  return record.kmLinks.map((link) => link.indicator.id).join(", ");
}

/** Adapter boundary that a server service can replace without changing the page. */
export function getNexusIntellectualPropertyContent(): NexusIntellectualPropertyContent {
  return {
    description:
      "Seluruh kekayaan intelektual resmi CoE BHT yang sudah lolos Tinjauan, mulai dari hak cipta sampai paten, beserta nomor pencatatan dan dokumen pendaftarannya.",
    officialNote:
      "Daftar ini hanya memuat rekam resmi. Pengajuan yang belum selesai diperiksa tetap berada di Tinjauan.",
    title: "Kekayaan Intelektual",
  };
}
