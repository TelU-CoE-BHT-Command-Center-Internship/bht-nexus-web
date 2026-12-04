import type { NexusKmIndicatorId } from "@data/content/nexus-km-indicators";
import {
  academicDisplayTitle,
  academicEvidenceLabel,
  type NexusAcademicView,
} from "@/features/academic/academic-content";
import { academicText } from "@/features/academic/academic-text";
import {
  activityDisplayTitle,
  activityEvidenceLabel,
  type NexusActivityView,
} from "@/features/activities/activities-content";
import { activitiesText } from "@/features/activities/activities-text";
import {
  contractProposalDisplayTitle,
  contractProposalEvidenceLabel,
  contractProposalPrimaryParty,
  type NexusContractProposalView,
} from "@/features/contract-proposals/contract-proposals-content";
import { contractProposalsText } from "@/features/contract-proposals/contract-proposals-text";
import type { NexusIntellectualPropertyView } from "@/features/intellectual-property/intellectual-property-content";
import { intellectualPropertyText } from "@/features/intellectual-property/intellectual-property-text";
import { metadataCompletionAvailabilityLabel } from "@/features/metadata-completion/metadata-completion-model";
import { metadataCompletionText } from "@/features/metadata-completion/metadata-completion-text";
import {
  type NexusMonitoringSourceFamily,
  type NexusMonitoringSourceHouse,
  nexusMonitoringSourceHouses,
} from "@/features/monitoring/monitoring-evaluation";
import {
  type NexusBusinessDatePrecision,
  type NexusEvaluationQuarter,
  parseBusinessDate,
} from "@/features/monitoring/monitoring-quarter";
import { activityUsesSubmissionDate } from "@/features/official-records/official-record-corrections";
import type { NexusOfficialRecordSet } from "@/features/official-records/official-records";
import type { OfficialRecordQuality } from "@/features/official-records/official-records-text";
import {
  type NexusPublicationView,
  publicationDisplayTitle,
} from "@/features/publications/publications-content";
import { publicationsText } from "@/features/publications/publications-text";

export type NexusMonitoringEvidenceState = "internal" | "public" | "unrecorded";

export type NexusMonitoringContributor = {
  id: string;
  /** Filled only when the source points at a canonical member. */
  memberId?: string;
  name: string;
};

/**
 * Business date that sets the quarter of a record. Update time, review time and source fetch time
 * are never used for this because they describe recording, not the event.
 */
export type NexusMonitoringBusinessDate =
  | {
      available: true;
      field: string;
      iso: string;
      label: string;
      /** Some sources only record the month; the day is never invented. */
      precision: NexusBusinessDatePrecision;
      quarter: NexusEvaluationQuarter;
      year: number;
    }
  | { available: false; field: string; reason: string };

/**
 * Whether an official record belongs to the period being measured. Precision order: the event date
 * outranks the record year, and the record year outranks the evaluation period the record was
 * logged in. A record whose year differs from the period is never counted even if its evaluation
 * period column names it.
 */
export type NexusMonitoringPeriodMembership =
  | {
      basis: "periode evaluasi" | "tahun rekam" | "tanggal peristiwa";
      state: "in-period";
    }
  | { reason: string; state: "out-of-period" };

export function resolveRecordPeriod(
  record: NexusMonitoringRecord,
  period: string,
): NexusMonitoringPeriodMembership {
  const date = record.businessDate;

  if (date.available) {
    return date.year === Number(period)
      ? { basis: "tanggal peristiwa", state: "in-period" }
      : {
          reason: `${date.field} rekam ini jatuh pada ${date.year}, di luar periode evaluasi ${period}.`,
          state: "out-of-period",
        };
  }

  if (record.sourceYear !== undefined) {
    return record.sourceYear === Number(period)
      ? { basis: "tahun rekam", state: "in-period" }
      : {
          reason: `Sumber mencatat rekam ini pada tahun ${record.sourceYear}, di luar periode evaluasi ${period}.`,
          state: "out-of-period",
        };
  }

  return record.evaluationPeriod === period
    ? { basis: "periode evaluasi", state: "in-period" }
    : {
        reason: `Rekam ini tercatat pada periode evaluasi ${record.evaluationPeriod}.`,
        state: "out-of-period",
      };
}

/**
 * Basis of a record's quarter: its business date, or the reported quarter when the date is not
 * recorded. The date always wins; a reported quarter never overwrites an existing date.
 */
export type NexusMonitoringQuarterBasis = "dilaporkan" | "tanggal";

/**
 * Quarter of a record in the period being measured. Records outside the period, and records with
 * neither date nor reported quarter, are never allocated to any TW; they stay readable as different
 * states in the display.
 */
export function monitoringRecordQuarterBasis(
  record: NexusMonitoringRecord,
  period: string,
): {
  basis: NexusMonitoringQuarterBasis;
  quarter: NexusEvaluationQuarter;
} | null {
  if (resolveRecordPeriod(record, period).state !== "in-period") return null;
  if (record.businessDate.available) {
    return { basis: "tanggal", quarter: record.businessDate.quarter };
  }
  if (record.reportedQuarter !== undefined) {
    return { basis: "dilaporkan", quarter: record.reportedQuarter };
  }
  return null;
}

export function monitoringRecordQuarter(
  record: NexusMonitoringRecord,
  period: string,
) {
  return monitoringRecordQuarterBasis(record, period)?.quarter ?? null;
}

type NexusMonitoringRecordCore = {
  businessDate: NexusMonitoringBusinessDate;
  contributors: readonly NexusMonitoringContributor[];
  evaluationPeriod: string;
  evidenceLabel: string;
  evidenceState: NexusMonitoringEvidenceState;
  house: NexusMonitoringSourceHouse;
  id: string;
  kmIds: readonly NexusKmIndicatorId[];
  /** Source note explaining a limitation or a difference between sources. */
  notes: readonly string[];
  publicId: string;
  quality: OfficialRecordQuality;
  /** Quarter per reporter; used only when the business date is not recorded. */
  reportedQuarter?: NexusEvaluationQuarter;
  /** Where the quarter value was reported from. */
  reportedQuarterSource?: string;
  /**
   * Record year per its source, separate from the evaluation period the record was logged in.
   * Filled only for families that record it; absence means the source records no year, not year
   * zero.
   */
  sourceYear?: number;
  /** One-line summary for the domain context in the list of forming data. */
  subtitle: string;
  title: string;
  updatedAt: string;
};

/**
 * Official record read by Monitoring. The original record is carried along so each family module
 * can use its own domain fields without Monitoring copying official data into a second collection.
 */
export type NexusMonitoringRecord =
  | (NexusMonitoringRecordCore & {
      academic: NexusAcademicView;
      family: "academic";
    })
  | (NexusMonitoringRecordCore & {
      activity: NexusActivityView;
      family: "activities";
    })
  | (NexusMonitoringRecordCore & {
      contract: NexusContractProposalView;
      family: "contracts";
    })
  | (NexusMonitoringRecordCore & {
      family: "intellectual-property";
      intellectualProperty: NexusIntellectualPropertyView;
    })
  | (NexusMonitoringRecordCore & {
      family: "publications";
      publication: NexusPublicationView;
    });

const evidenceStateLabels: Record<NexusMonitoringEvidenceState, string> = {
  internal: "Tersimpan internal",
  public: "Tautan tersedia",
  unrecorded: "Belum tercatat",
};

function unavailableDate(
  field: string,
  reason: string,
): NexusMonitoringBusinessDate {
  return { available: false, field, reason };
}

function provenanceNotes(
  provenance: readonly { note?: string }[],
): readonly string[] {
  return [
    ...new Set(
      provenance
        .map((entry) => entry.note?.trim())
        .filter((note): note is string => Boolean(note)),
    ),
  ];
}

function resolveBusinessDate(
  field: string,
  value: string | undefined,
  missingReason: string,
): NexusMonitoringBusinessDate {
  const parsed = parseBusinessDate(value);
  if (!parsed) return unavailableDate(field, missingReason);

  return {
    available: true,
    field,
    iso: parsed.iso,
    label: parsed.label,
    precision: parsed.precision,
    quarter: parsed.quarter,
    year: parsed.year,
  };
}

function publicationRecord(
  publication: NexusPublicationView,
): NexusMonitoringRecord {
  return {
    businessDate: resolveBusinessDate(
      "Tanggal terbit",
      publication.publishedOn,
      publication.year
        ? "Worksheet asal rekam ini tidak memuat kolom tanggal terbit, baru tahun terbitnya."
        : "Sumber belum mencatat tahun maupun tanggal terbit.",
    ),
    contributors: publication.authors.map((author) => ({
      id: author.id,
      memberId: author.memberId,
      name: author.name,
    })),
    evaluationPeriod: publication.evaluationPeriod,
    evidenceLabel: publication.publisherUrl
      ? "Tautan penerbit tersedia"
      : evidenceStateLabels.unrecorded,
    evidenceState: publication.publisherUrl ? "public" : "unrecorded",
    family: "publications",
    house: nexusMonitoringSourceHouses.publications,
    id: publication.id,
    kmIds: publication.kmLinks.map((link) => link.indicator.id),
    notes: provenanceNotes(publication.provenance),
    publicId: publication.publicId,
    publication,
    quality: publication.quality,
    reportedQuarter: publication.reportedQuarter,
    reportedQuarterSource: publication.reportedQuarterSource,
    sourceYear: publication.year,
    subtitle: publication.venue,
    title: publicationDisplayTitle(publicationsText("id"), publication),
    updatedAt: publication.updatedAt,
  };
}

function activityRecord(activity: NexusActivityView): NexusMonitoringRecord {
  return {
    activity,
    businessDate: activityUsesSubmissionDate(activity)
      ? resolveBusinessDate(
          "Tanggal pengajuan",
          activity.submittedOn,
          "Sumber belum mencatat tanggal pengajuan proposalnya.",
        )
      : resolveBusinessDate(
          "Tanggal kegiatan",
          activity.eventDate,
          "Sumber belum mencatat tanggal pelaksanaannya.",
        ),
    contributors: activity.primaryParty
      ? [{ id: `${activity.id}-pihak`, name: activity.primaryParty }]
      : [],
    evaluationPeriod: activity.evaluationPeriod,
    evidenceLabel: activityEvidenceLabel("id", activity),
    evidenceState: activity.evidenceStatus,
    family: "activities",
    house: nexusMonitoringSourceHouses.activities,
    id: activity.id,
    kmIds: activity.kmLinks.map((link) => link.indicator.id),
    notes: provenanceNotes(activity.provenance),
    publicId: activity.publicId,
    quality: activity.quality,
    reportedQuarter: activity.reportedQuarter,
    reportedQuarterSource: activity.reportedQuarterSource,
    subtitle: activitiesText("id").kinds[activity.kind],
    title: activityDisplayTitle(activitiesText("id"), activity),
    updatedAt: activity.updatedAt,
  };
}

function intellectualPropertyRecord(
  record: NexusIntellectualPropertyView,
): NexusMonitoringRecord {
  return {
    businessDate: resolveBusinessDate(
      "Tanggal pengajuan",
      record.filedOn,
      "Sumber belum mencatat tanggal pengajuannya.",
    ),
    contributors: record.creators.map((creator) => ({
      id: creator.id,
      memberId: creator.memberId,
      name: creator.name,
    })),
    evaluationPeriod: record.evaluationPeriod,
    evidenceLabel: metadataCompletionAvailabilityLabel(
      metadataCompletionText("id"),
      record.resolvedMetadata,
      "documentUrl",
      record.missingFields.includes("documentUrl"),
      record.documentAccess === "internal"
        ? evidenceStateLabels.internal
        : evidenceStateLabels.public,
    ),
    evidenceState: record.documentAccess,
    family: "intellectual-property",
    house: nexusMonitoringSourceHouses["intellectual-property"],
    id: record.id,
    intellectualProperty: record,
    kmIds: record.kmLinks.map((link) => link.indicator.id),
    notes: provenanceNotes(record.provenance),
    publicId: record.publicId,
    quality: record.quality,
    reportedQuarter: record.reportedQuarter,
    reportedQuarterSource: record.reportedQuarterSource,
    sourceYear: record.year,
    subtitle: intellectualPropertyText("id").protections[record.protection],
    title: record.title,
    updatedAt: record.updatedAt,
  };
}

/**
 * The business date of a Contracts & Proposals record depends on its form. A proposal is measured
 * from its submission date (a proposal has no contract that has started), a contract from its start
 * date.
 */
function contractBusinessDate(contract: NexusContractProposalView) {
  if (contract.group === "proposal") {
    return resolveBusinessDate(
      "Tanggal pengajuan",
      contract.submittedOn,
      "Sumber belum mencatat tanggal pengajuan proposalnya.",
    );
  }

  return resolveBusinessDate(
    "Tanggal mulai kontrak",
    contract.contractStart,
    "Sumber belum mencatat tanggal mulai kontraknya.",
  );
}

function contractRecord(
  contract: NexusContractProposalView,
): NexusMonitoringRecord {
  const party = contractProposalPrimaryParty(contract);

  return {
    businessDate: contractBusinessDate(contract),
    contract,
    contributors: party ? [{ id: `${contract.id}-pihak`, name: party }] : [],
    evaluationPeriod: contract.evaluationPeriod,
    evidenceLabel: contractProposalEvidenceLabel("id", contract),
    evidenceState: contract.evidenceStatus,
    family: "contracts",
    house: nexusMonitoringSourceHouses.contracts,
    id: contract.id,
    kmIds: contract.kmLinks.map((link) => link.indicator.id),
    notes: provenanceNotes(contract.provenance),
    publicId: contract.publicId,
    quality: contract.quality,
    reportedQuarter: contract.reportedQuarter,
    reportedQuarterSource: contract.reportedQuarterSource,
    subtitle: contractProposalsText("id").kinds[contract.kind],
    title: contractProposalDisplayTitle(contractProposalsText("id"), contract),
    updatedAt: contract.updatedAt,
  };
}

function academicRecord(academic: NexusAcademicView): NexusMonitoringRecord {
  return {
    academic,
    businessDate: unavailableDate(
      "Tanggal kegiatan",
      academic.year
        ? "Sumber baru mencatat tahun kegiatan, belum tanggalnya."
        : "Sumber belum mencatat tahun maupun tanggal kegiatan.",
    ),
    contributors: academic.mentors.map((mentor) => ({
      id: mentor.id,
      memberId: mentor.memberId,
      name: mentor.name,
    })),
    evaluationPeriod: academic.evaluationPeriod,
    evidenceLabel: academicEvidenceLabel("id", academic),
    evidenceState: academic.evidenceStatus,
    family: "academic",
    house: nexusMonitoringSourceHouses.academic,
    id: academic.id,
    kmIds: academic.kmLinks.map((link) => link.indicator.id),
    notes: provenanceNotes(academic.provenance),
    publicId: academic.publicId,
    quality: academic.quality,
    reportedQuarter: academic.reportedQuarter,
    reportedQuarterSource: academic.reportedQuarterSource,
    sourceYear: academic.year,
    subtitle: academicText("id").activities[academic.activity],
    title: academicDisplayTitle(academicText("id"), academic),
    updatedAt: academic.updatedAt,
  };
}

/**
 * One read door for official records for Monitoring. It keeps no copy: the records are the same set
 * the Official Data page shows in the current session, so a record has one truth.
 */
export function nexusMonitoringRecordsFrom(
  set: NexusOfficialRecordSet,
): readonly NexusMonitoringRecord[] {
  return [
    ...set.publications.map(publicationRecord),
    ...set.activities.map(activityRecord),
    ...set.intellectualProperty.map(intellectualPropertyRecord),
    ...set.contracts.map(contractRecord),
    ...set.academic.map(academicRecord),
  ];
}

export function nexusMonitoringRecordsByFamily(
  family: NexusMonitoringSourceFamily,
  records: readonly NexusMonitoringRecord[],
) {
  return records.filter((record) => record.family === family);
}
