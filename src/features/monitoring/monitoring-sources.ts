import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import type { NexusKmIndicatorId } from "@/shared/content/nexus-km-indicators";
import { metadataCompletionAvailabilityLabel } from "@/shared/metadata-completion/metadata-completion-model";
import { metadataCompletionText } from "@/shared/metadata-completion/metadata-completion-text";
import {
  academicDisplayTitle,
  academicEvidenceLabel,
  type NexusAcademicView,
} from "@/shared/official-records/academic-content";
import { academicText } from "@/shared/official-records/academic-text";
import {
  activityDisplayTitle,
  activityEvidenceLabel,
  type NexusActivityView,
} from "@/shared/official-records/activities-content";
import { activitiesText } from "@/shared/official-records/activities-text";
import {
  contractProposalDisplayTitle,
  contractProposalEvidenceLabel,
  contractProposalPrimaryParty,
  type NexusContractProposalView,
} from "@/shared/official-records/contract-proposals-content";
import { contractProposalsText } from "@/shared/official-records/contract-proposals-text";
import type { NexusIntellectualPropertyView } from "@/shared/official-records/intellectual-property-content";
import { intellectualPropertyText } from "@/shared/official-records/intellectual-property-text";
import { monitoringCoreText } from "@/shared/official-records/monitoring-core-text";
import {
  type NexusMonitoringSourceFamily,
  type NexusMonitoringSourceHouse,
  nexusMonitoringSourceHouse,
} from "@/shared/official-records/monitoring-evaluation";
import {
  type NexusBusinessDatePrecision,
  type NexusEvaluationQuarter,
  parseBusinessDate,
} from "@/shared/official-records/monitoring-quarter";
import { activityUsesSubmissionDate } from "@/shared/official-records/official-record-corrections";
import type { NexusOfficialRecordSet } from "@/shared/official-records/official-records";
import type { OfficialRecordQuality } from "@/shared/official-records/official-records-text";
import {
  type NexusPublicationView,
  publicationDisplayTitle,
} from "@/shared/official-records/publications-content";
import { publicationsText } from "@/shared/official-records/publications-text";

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
  locale: Locale,
): NexusMonitoringPeriodMembership {
  const { periodMembership } = monitoringCoreText(locale);
  const date = record.businessDate;

  if (date.available) {
    return date.year === Number(period)
      ? { basis: "tanggal peristiwa", state: "in-period" }
      : {
          reason: fill(periodMembership.outOfPeriodDate, {
            field: date.field,
            period,
            year: date.year,
          }),
          state: "out-of-period",
        };
  }

  if (record.sourceYear !== undefined) {
    return record.sourceYear === Number(period)
      ? { basis: "tahun rekam", state: "in-period" }
      : {
          reason: fill(periodMembership.outOfPeriodSourceYear, {
            period,
            sourceYear: record.sourceYear,
          }),
          state: "out-of-period",
        };
  }

  return record.evaluationPeriod === period
    ? { basis: "periode evaluasi", state: "in-period" }
    : {
        reason: fill(periodMembership.outOfPeriodEvaluationPeriod, {
          evaluationPeriod: record.evaluationPeriod,
        }),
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
  locale: Locale,
): {
  basis: NexusMonitoringQuarterBasis;
  quarter: NexusEvaluationQuarter;
} | null {
  if (resolveRecordPeriod(record, period, locale).state !== "in-period") {
    return null;
  }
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
  locale: Locale,
) {
  return monitoringRecordQuarterBasis(record, period, locale)?.quarter ?? null;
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
  locale: Locale,
): NexusMonitoringBusinessDate {
  const parsed = parseBusinessDate(value, locale);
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
  locale: Locale,
): NexusMonitoringRecord {
  const text = monitoringCoreText(locale);
  const pubText = publicationsText(locale);
  return {
    businessDate: resolveBusinessDate(
      text.dateFields.publishedOn,
      publication.publishedOn,
      publication.year
        ? text.dateMissingReasons.publicationYearOnly
        : text.dateMissingReasons.publicationMissing,
      locale,
    ),
    contributors: publication.authors.map((author) => ({
      id: author.id,
      memberId: author.memberId,
      name: author.name,
    })),
    evaluationPeriod: publication.evaluationPeriod,
    evidenceLabel: publication.publisherUrl
      ? text.publisherUrlAvailable
      : text.evidenceStates.unrecorded,
    evidenceState: publication.publisherUrl ? "public" : "unrecorded",
    family: "publications",
    house: nexusMonitoringSourceHouse("publications", locale),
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
    title: publicationDisplayTitle(pubText, publication),
    updatedAt: publication.updatedAt,
  };
}

function activityRecord(
  activity: NexusActivityView,
  locale: Locale,
): NexusMonitoringRecord {
  const text = monitoringCoreText(locale);
  const actText = activitiesText(locale);
  return {
    activity,
    businessDate: activityUsesSubmissionDate(activity)
      ? resolveBusinessDate(
          text.dateFields.submittedOn,
          activity.submittedOn,
          text.dateMissingReasons.activitySubmittedMissing,
          locale,
        )
      : resolveBusinessDate(
          text.dateFields.eventDate,
          activity.eventDate,
          text.dateMissingReasons.activityEventMissing,
          locale,
        ),
    contributors: activity.primaryParty
      ? [{ id: `${activity.id}-pihak`, name: activity.primaryParty }]
      : [],
    evaluationPeriod: activity.evaluationPeriod,
    evidenceLabel: activityEvidenceLabel(locale, activity),
    evidenceState: activity.evidenceStatus,
    family: "activities",
    house: nexusMonitoringSourceHouse("activities", locale),
    id: activity.id,
    kmIds: activity.kmLinks.map((link) => link.indicator.id),
    notes: provenanceNotes(activity.provenance),
    publicId: activity.publicId,
    quality: activity.quality,
    reportedQuarter: activity.reportedQuarter,
    reportedQuarterSource: activity.reportedQuarterSource,
    subtitle: actText.kinds[activity.kind],
    title: activityDisplayTitle(actText, activity),
    updatedAt: activity.updatedAt,
  };
}

function intellectualPropertyRecord(
  record: NexusIntellectualPropertyView,
  locale: Locale,
): NexusMonitoringRecord {
  const text = monitoringCoreText(locale);
  return {
    businessDate: resolveBusinessDate(
      text.dateFields.submittedOn,
      record.filedOn,
      text.dateMissingReasons.ipFiledMissing,
      locale,
    ),
    contributors: record.creators.map((creator) => ({
      id: creator.id,
      memberId: creator.memberId,
      name: creator.name,
    })),
    evaluationPeriod: record.evaluationPeriod,
    evidenceLabel: metadataCompletionAvailabilityLabel(
      metadataCompletionText(locale),
      record.resolvedMetadata,
      "documentUrl",
      record.missingFields.includes("documentUrl"),
      record.documentAccess === "internal"
        ? text.evidenceStates.internal
        : text.evidenceStates.public,
    ),
    evidenceState: record.documentAccess,
    family: "intellectual-property",
    house: nexusMonitoringSourceHouse("intellectual-property", locale),
    id: record.id,
    intellectualProperty: record,
    kmIds: record.kmLinks.map((link) => link.indicator.id),
    notes: provenanceNotes(record.provenance),
    publicId: record.publicId,
    quality: record.quality,
    reportedQuarter: record.reportedQuarter,
    reportedQuarterSource: record.reportedQuarterSource,
    sourceYear: record.year,
    subtitle: intellectualPropertyText(locale).protections[record.protection],
    title: record.title,
    updatedAt: record.updatedAt,
  };
}

/**
 * The business date of a Contracts & Proposals record depends on its form. A proposal is measured
 * from its submission date (a proposal has no contract that has started), a contract from its start
 * date.
 */
function contractBusinessDate(
  contract: NexusContractProposalView,
  locale: Locale,
) {
  const text = monitoringCoreText(locale);
  if (contract.group === "proposal") {
    return resolveBusinessDate(
      text.dateFields.submittedOn,
      contract.submittedOn,
      text.dateMissingReasons.contractProposalMissing,
      locale,
    );
  }

  return resolveBusinessDate(
    text.dateFields.contractStart,
    contract.contractStart,
    text.dateMissingReasons.contractStartMissing,
    locale,
  );
}

function contractRecord(
  contract: NexusContractProposalView,
  locale: Locale,
): NexusMonitoringRecord {
  const party = contractProposalPrimaryParty(contract);
  const contractText = contractProposalsText(locale);

  return {
    businessDate: contractBusinessDate(contract, locale),
    contract,
    contributors: party ? [{ id: `${contract.id}-pihak`, name: party }] : [],
    evaluationPeriod: contract.evaluationPeriod,
    evidenceLabel: contractProposalEvidenceLabel(locale, contract),
    evidenceState: contract.evidenceStatus,
    family: "contracts",
    house: nexusMonitoringSourceHouse("contracts", locale),
    id: contract.id,
    kmIds: contract.kmLinks.map((link) => link.indicator.id),
    notes: provenanceNotes(contract.provenance),
    publicId: contract.publicId,
    quality: contract.quality,
    reportedQuarter: contract.reportedQuarter,
    reportedQuarterSource: contract.reportedQuarterSource,
    subtitle: contractText.kinds[contract.kind],
    title: contractProposalDisplayTitle(contractText, contract),
    updatedAt: contract.updatedAt,
  };
}

function academicRecord(
  academic: NexusAcademicView,
  locale: Locale,
): NexusMonitoringRecord {
  const text = monitoringCoreText(locale);
  const acadText = academicText(locale);
  return {
    academic,
    businessDate: unavailableDate(
      text.dateFields.eventDate,
      academic.year
        ? text.dateMissingReasons.academicYearOnly
        : text.dateMissingReasons.academicMissing,
    ),
    contributors: academic.mentors.map((mentor) => ({
      id: mentor.id,
      memberId: mentor.memberId,
      name: mentor.name,
    })),
    evaluationPeriod: academic.evaluationPeriod,
    evidenceLabel: academicEvidenceLabel(locale, academic),
    evidenceState: academic.evidenceStatus,
    family: "academic",
    house: nexusMonitoringSourceHouse("academic", locale),
    id: academic.id,
    kmIds: academic.kmLinks.map((link) => link.indicator.id),
    notes: provenanceNotes(academic.provenance),
    publicId: academic.publicId,
    quality: academic.quality,
    reportedQuarter: academic.reportedQuarter,
    reportedQuarterSource: academic.reportedQuarterSource,
    sourceYear: academic.year,
    subtitle: acadText.activities[academic.activity],
    title: academicDisplayTitle(acadText, academic),
    updatedAt: academic.updatedAt,
  };
}

/**
 * One read door for official records for Monitoring. It keeps no copy: the records are the same set
 * the Official Data page shows in the current session, so a record has one truth.
 */
export function nexusMonitoringRecordsFrom(
  set: NexusOfficialRecordSet,
  locale: Locale,
): readonly NexusMonitoringRecord[] {
  return [
    ...set.publications.map((item) => publicationRecord(item, locale)),
    ...set.activities.map((item) => activityRecord(item, locale)),
    ...set.intellectualProperty.map((item) =>
      intellectualPropertyRecord(item, locale),
    ),
    ...set.contracts.map((item) => contractRecord(item, locale)),
    ...set.academic.map((item) => academicRecord(item, locale)),
  ];
}

export function nexusMonitoringRecordsByFamily(
  family: NexusMonitoringSourceFamily,
  records: readonly NexusMonitoringRecord[],
) {
  return records.filter((record) => record.family === family);
}
