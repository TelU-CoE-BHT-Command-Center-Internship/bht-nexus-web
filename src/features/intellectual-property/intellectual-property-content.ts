import {
  kmIndicator,
  type NexusKmIndicator,
} from "@data/content/nexus-km-indicators";
import { officialKpiEmptyCopy } from "@/components/workspace/official-kpi";
import type { IntellectualPropertyText } from "@/features/intellectual-property/intellectual-property-text";
import type { NexusMemberId } from "@/features/members/member-identity";
import {
  type MetadataCompletionFieldKey,
  type MetadataCompletionProposal,
  type MetadataCompletionResolutions,
  metadataCompletionFieldLabels,
} from "@/features/metadata-completion/metadata-completion-model";
import type { OfficialRecordQuality } from "@/features/official-records/official-records-text";
import type { Locale } from "@/i18n/locales";
import type { IntellectualPropertySummary } from "@/lib/api-house-records";

type IntellectualPropertyIndicatorId = "KM-15" | "KM-16";

export type IntellectualPropertyProtection =
  IntellectualPropertySummary["protection"];

type IntellectualPropertyQuality = OfficialRecordQuality;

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
    decision: string;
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

/**
 * The KM link is only made once the completion decision gives a clear protection type and a
 * registration number that really exists. An exception for the registration number still completes
 * the metadata but does not show the record meets the indicator evidence.
 */
export function normalizeProjectedIntellectualProperty<
  Record extends NexusIntellectualPropertyView,
>(text: IntellectualPropertyText, record: Record): Record {
  if (record.kmLinks.length > 0) return record;
  if (
    record.protection === "unclassified" ||
    !record.registrationNumber ||
    record.missingFields.includes("protectionType") ||
    record.missingFields.includes("registrationNumber")
  ) {
    return record;
  }

  const indicatorId: IntellectualPropertyIndicatorId =
    record.protection === "patent" ? "KM-16" : "KM-15";
  return {
    ...record,
    kmLinks: [
      {
        indicator: kmIndicator(indicatorId),
        note:
          indicatorId === "KM-16"
            ? text.pengajuanPatenTahunBerjalanSampai
            : text.pengajuanHkiTahunBerjalanSampai,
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
  locale: Locale,
  record: NexusIntellectualPropertyView,
) {
  if (record.kmLinks.length === 0)
    return officialKpiEmptyCopy(locale, record.kpiResolutionStatus).label;
  return record.kmLinks.map((link) => link.indicator.id).join(", ");
}

/** Adapter boundary that a server service can replace without changing the page. */
export function getNexusIntellectualPropertyContent(
  text: IntellectualPropertyText,
): NexusIntellectualPropertyContent {
  return {
    description: text.seluruhKekayaanIntelektualResmiCoe,
    officialNote: text.daftarIniHanyaMemuatRekam,
    title: text.kekayaanIntelektual,
  };
}
