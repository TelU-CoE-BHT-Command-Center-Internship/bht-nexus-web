import type {
  NexusKmIndicatorCategory,
  NexusKmIndicatorId,
} from "@data/content/nexus-km-indicators";
import {
  academicMentorNames,
  type NexusAcademicView,
} from "@/features/academic/academic-content";
import { academicText } from "@/features/academic/academic-text";
import type { NexusActivityView } from "@/features/activities/activities-content";
import { activitiesText } from "@/features/activities/activities-text";
import {
  contractProposalPrimaryParty,
  type NexusContractProposalView,
} from "@/features/contract-proposals/contract-proposals-content";
import { contractProposalsText } from "@/features/contract-proposals/contract-proposals-text";
import {
  intellectualPropertyCreatorNames,
  type NexusIntellectualPropertyView,
} from "@/features/intellectual-property/intellectual-property-content";
import { intellectualPropertyText } from "@/features/intellectual-property/intellectual-property-text";
import {
  type NexusEvaluationPeriodId,
  type NexusMonitoringSourceFamily,
  nexusCategoryEvaluations,
  nexusDomainHref,
  nexusIndicatorHref,
  nexusMonitoringSourceHouses,
} from "@/features/monitoring/monitoring-evaluation";
import {
  measureIndicator,
  type NexusAssessedRecord,
  type NexusCountingState,
  type NexusIndicatorMeasurement,
  type NexusIndicatorStatus,
  type NexusMonitoringCountingSummary,
  type NexusMonitoringInput,
  nexusCountingLabels,
  nexusIndicatorStatusLabels,
  nexusIndicatorStatusTones,
  summarizeCategory,
} from "@/features/monitoring/monitoring-measurement";
import { nexusMonitoringPeriodHref } from "@/features/monitoring/monitoring-period";
import {
  type NexusEvaluationQuarter,
  nexusQuarterLabels,
  nexusQuarterRangeLabels,
  nexusQuarters,
} from "@/features/monitoring/monitoring-quarter";
import {
  monitoringRecordQuarterBasis,
  type NexusMonitoringEvidenceState,
  type NexusMonitoringQuarterBasis,
  type NexusMonitoringRecord,
} from "@/features/monitoring/monitoring-sources";
import type { MonitoringTone } from "@/features/monitoring/monitoring-ui";
import { activityUsesSubmissionDate } from "@/features/official-records/official-record-corrections";
import type { OfficialRecordQuality } from "@/features/official-records/official-records-text";
import {
  type NexusPublicationView,
  publicationAuthorNames,
  publicationQuartileLabel,
} from "@/features/publications/publications-content";
import { publicationsText } from "@/features/publications/publications-text";

/**
 * View shape for the overview of one KM domain and the detail of one indicator. Both start from the
 * same measurement, so figures on the domain overview and its detail page never differ.
 */
export type MonitoringIndicatorSummary = {
  detailHref: string;
  houseHref: string;
  houseLabel: string;
  id: NexusKmIndicatorId;
  label: string;
  number: number;
  /** Ratio of achievement to target in percent; may exceed 100. */
  progressPercent: number | null;
  realization: number | null;
  status: NexusIndicatorStatus;
  statusLabel: string;
  statusTone: MonitoringTone;
  target: number | null;
  /** Target text as written when the workbook has no single number. */
  targetLiteral: string | null;
};

export type MonitoringSourceShareView = {
  href: string;
  id: string;
  indicators: number;
  label: string;
  records: number;
  share: number;
};

/**
 * Gap between an indicator's achievement and its own target. The value is the plain difference;
 * there is no "at risk" or "critical" threshold because the KM 2026 workbook sets none.
 */
export type MonitoringGapView = {
  detailHref: string;
  gap: number;
  id: NexusKmIndicatorId;
  label: string;
  progressPercent: number | null;
  realization: number;
  target: number;
};

/**
 * One slice of a composition. The original value is kept so the legend and text summary never round
 * the same proportion two ways.
 */
export type MonitoringBreakdownSlice = {
  detail: string;
  id: string;
  label: string;
  share: number;
  value: number;
};

/**
 * A distribution and the population it represents. `population` always equals the sum of all
 * slices, including the "unclassified" slice, so the chart never silently drops records.
 */
export type MonitoringBreakdownView = {
  centerLabel: string;
  description: string;
  id: string;
  population: number;
  slices: readonly MonitoringBreakdownSlice[];
  title: string;
  unitLabel: string;
};

/** Linked records compared with the records actually counted. */
export type MonitoringCountingView = {
  items: readonly MonitoringBreakdownSlice[];
  linked: number;
  summary: string;
};

export type MonitoringDomainView = {
  category: NexusKmIndicatorCategory;
  /** Domain indicators whose achievement can be compared with their target. */
  computable: number;
  contributingRecords: number;
  /** Shape of the official records that form this domain's achievement. */
  recordForms: MonitoringBreakdownView | null;
  counting: MonitoringCountingView;
  gaps: readonly MonitoringGapView[];
  indicators: readonly MonitoringIndicatorSummary[];
  /** Indicator range of the domain, e.g. `KM-9 to KM-18`. */
  indicatorRange: string;
  /** Domain name as is, used in all overview text. */
  label: string;
  notComputable: number;
  /** Why an indicator cannot be computed yet, as the source states it. */
  notes: readonly string[];
  notReached: number;
  period: NexusEvaluationPeriodId;
  reached: number;
  reachedShare: number;
  sources: readonly MonitoringSourceShareView[];
  total: number;
};

function indicatorSummary(
  measurement: NexusIndicatorMeasurement,
): MonitoringIndicatorSummary {
  const { evaluation } = measurement;
  const house = nexusMonitoringSourceHouses[evaluation.sourceFamily];

  return {
    detailHref: nexusMonitoringPeriodHref(
      nexusIndicatorHref(evaluation.indicator.id),
      measurement.period,
    ),
    houseHref: house.href,
    houseLabel: house.label,
    id: evaluation.indicator.id,
    label: evaluation.indicator.label,
    number: evaluation.indicator.number,
    progressPercent:
      measurement.progress === null
        ? null
        : Math.round(measurement.progress * 100),
    realization: measurement.realization,
    status: measurement.status,
    statusLabel: nexusIndicatorStatusLabels[measurement.status],
    statusTone: nexusIndicatorStatusTones[measurement.status],
    target: measurement.target.value,
    targetLiteral: measurement.target.literal,
  };
}

/**
 * Indicators whose achievement is still below target, largest gap first. This answers "which is
 * furthest from its own target", not how fast it is progressing.
 */
function targetGaps(
  indicators: readonly MonitoringIndicatorSummary[],
): readonly MonitoringGapView[] {
  return indicators
    .flatMap((indicator) => {
      const { realization, target } = indicator;
      if (realization === null || target === null) return [];
      if (realization >= target) return [];

      return [
        {
          detailHref: indicator.detailHref,
          gap: target - realization,
          id: indicator.id,
          label: indicator.label,
          progressPercent: indicator.progressPercent,
          realization,
          target,
        },
      ];
    })
    .sort(
      (first, second) =>
        second.gap - first.gap ||
        first.id.localeCompare(second.id, "id-ID", { numeric: true }),
    );
}

/**
 * Explains why some indicators cannot be computed yet. The reason comes from the source itself
 * (target not recorded, combined target that cannot be compared as one number, or a value that is
 * not a record count), so the state is never a label without explanation.
 */
function computabilityNotes(
  measurements: readonly NexusIndicatorMeasurement[],
): readonly string[] {
  const notes: string[] = [];

  const withoutTarget = measurements
    .filter((measurement) => measurement.status === "target-belum-tersedia")
    .map((measurement) => measurement.evaluation.indicator.id);
  if (withoutTarget.length > 0) {
    notes.push(
      `Target evaluasi belum ditetapkan untuk ${withoutTarget.join(", ")}, sehingga capaiannya belum dapat dihitung.`,
    );
  }

  for (const measurement of measurements) {
    const { evaluation, target } = measurement;
    if (target.value === null && target.literal !== null) {
      notes.push(
        `Target ${evaluation.indicator.id} tercatat sebagai ${target.literal} yang menggabungkan jumlah dan nilai rupiah, sehingga tidak dibandingkan sebagai satu angka. Tetapkan target angka melalui Kelola target bila indikator ini hendak dihitung.`,
      );
    }
    if (evaluation.realization.kind === "unavailable") {
      notes.push(
        `${evaluation.indicator.id}: ${evaluation.realization.reason}`,
      );
    }
  }

  return notes;
}

function indicatorRange(indicators: readonly MonitoringIndicatorSummary[]) {
  const first = indicators[0];
  const last = indicators[indicators.length - 1];
  if (!first || !last) return "Belum ada indikator";
  return first.id === last.id ? first.id : `${first.id} sampai ${last.id}`;
}

/**
 * Form of an official record per its data home. Each family uses its own closed vocabulary (work
 * form, activity type, contract type, protection form, academic activity form), so values always
 * come from a list the source knows, not free text.
 */
function recordFormLabel(record: NexusMonitoringRecord) {
  switch (record.family) {
    case "publications":
      return publicationsText("id").types[record.publication.type];
    case "activities":
      return activitiesText("id").kinds[record.activity.kind];
    case "intellectual-property":
      return intellectualPropertyText("id").protections[
        record.intellectualProperty.protection
      ];
    case "contracts":
      return contractProposalsText("id").kinds[record.contract.kind];
    default:
      return academicText("id").activities[record.academic.activity];
  }
}

/**
 * Distribution of a record population by one field. Records whose field is empty still appear as
 * their own slice, so the slices always add up to the population.
 */
function buildBreakdown(
  id: string,
  title: string,
  description: string,
  unitLabel: string,
  centerLabel: string,
  values: readonly (string | undefined)[],
  /**
   * Label of each slice. The centred shape states the record count here because the value column at
   * the right edge is omitted, so the number stays readable as text and not only implied by ring
   * size.
   */
  detail: (value: number, percent: number, population: number) => string = (
    _value,
    percent,
    population,
  ) => `${percent}% dari ${population} ${unitLabel}`,
): MonitoringBreakdownView | null {
  if (values.length === 0) return null;

  const counts = new Map<string, number>();
  for (const value of values) {
    const key = value?.trim() || "Belum terklasifikasi";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const population = values.length;
  const slices = [...counts.entries()]
    .map(([label, value]) => ({
      detail: detail(value, Math.round((value / population) * 100), population),
      id: label,
      label,
      share: value / population,
      value,
    }))
    .sort(
      (first, second) =>
        second.value - first.value ||
        first.label.localeCompare(second.label, "id-ID"),
    );

  return {
    centerLabel,
    description,
    id,
    population,
    slices,
    title,
    unitLabel,
  };
}

const countingOrder: readonly NexusCountingState[] = [
  "counted",
  "needs-verification",
  "not-counted",
];

const countingDetails: Record<NexusCountingState, string> = {
  counted: "Memenuhi ketentuan indikator pada periode ini",
  "needs-verification":
    "Bidang penentu belum tercatat, sehingga ketentuannya belum dapat diperiksa",
  "not-counted":
    "Di luar periode evaluasi atau belum memenuhi ketentuan indikator",
};

function buildCountingView(
  counting: NexusMonitoringCountingSummary,
): MonitoringCountingView {
  const values: Record<NexusCountingState, number> = {
    counted: counting.counted,
    "needs-verification": counting.needsVerification,
    "not-counted": counting.notCounted,
  };
  const { linked } = counting;

  return {
    items: countingOrder.map((state) => ({
      detail: countingDetails[state],
      id: state,
      label: nexusCountingLabels[state],
      share: linked === 0 ? 0 : values[state] / linked,
      value: values[state],
    })),
    linked,
    summary:
      linked === 0
        ? "Belum ada rekam resmi yang tertaut ke indikator domain ini pada periode berjalan."
        : `${counting.counted} dari ${linked} rekam tertaut membentuk realisasi. Sisanya tetap tercantum pada rincian indikatornya beserta alasannya.`,
  };
}

export function buildDomainView(
  category: NexusKmIndicatorCategory,
  input: NexusMonitoringInput,
): MonitoringDomainView {
  const summary = summarizeCategory(category, input);
  const indicators = summary.measurements.map(indicatorSummary);
  const contributingByPublicId = new Map<string, NexusMonitoringRecord>();
  for (const measurement of summary.measurements) {
    for (const record of measurement.contributing) {
      contributingByPublicId.set(record.publicId, record);
    }
  }

  return {
    category,
    computable: summary.computable,
    contributingRecords: summary.contributingRecords,
    counting: buildCountingView(summary.counting),
    recordForms: buildBreakdown(
      "bentuk-rekam",
      "Bentuk Rekam Pembentuk",
      `Bentuk rekam resmi yang membentuk realisasi indikator ${category} pada periode berjalan, menurut kosakata rumah data asalnya.`,
      "rekam",
      "rekam",
      [...contributingByPublicId.values()].map(recordFormLabel),
    ),
    gaps: targetGaps(indicators),
    indicators,
    indicatorRange: indicatorRange(indicators),
    label: category,
    notComputable: summary.notComputable,
    notes: computabilityNotes(summary.measurements),
    notReached: summary.notReached,
    period: summary.period,
    reached: summary.reached,
    reachedShare: summary.reachedShare,
    sources: summary.sourceBreakdown.map((source) => ({
      href: source.href,
      id: source.family,
      indicators: source.indicators,
      label: source.label,
      records: source.records,
      share: source.share,
    })),
    total: summary.total,
  };
}

/**
 * One quarter in the achievement distribution: the number of official records whose business date
 * falls in it.
 */
export type MonitoringQuarterPoint = {
  id: NexusEvaluationQuarter;
  label: string;
  rangeLabel: string;
  value: number;
};

/**
 * Achievement distribution per quarter. A quarter can only be built when the official data home
 * records the event date; update time and review time are never used instead because they describe
 * recording, not the event.
 */
export type MonitoringQuarterlyView =
  | {
      available: true;
      /** Name of the date that sets the quarter, e.g. Activity date. */
      field: string;
      points: readonly MonitoringQuarterPoint[];
      /** Records without a recorded date, so outside the four quarters. */
      undated: number;
    }
  | { available: false; field: string; reason: string };

/**
 * One metadata field of a record. Long fields such as name lists or venue names take a full row so
 * the value is not cut off.
 */
export type MonitoringRecordField = {
  label: string;
  value: string;
  wide?: boolean;
};

/**
 * Record values that can be corrected directly from Monitoring, read from the same official record.
 * The date is only filled when the source records a full date; a month-precision date is never
 * turned into an invented date.
 */
export type MonitoringRecordCorrectionSnapshot = {
  /** Name of the data home's date field; `null` when that home has no date. */
  businessDateField: string | null;
  businessDateIso: string;
  /**
   * Date key of the server correction for the data home, e.g. `publicationDate` or `contractStart`;
   * `null` when it has no date.
   */
  businessDateKey: string | null;
  /** Note for a month-precision date that cannot become a date yet. */
  businessDateNote: string | null;
  family: NexusMonitoringSourceFamily;
  kmIds: readonly NexusKmIndicatorId[];
  protection?: NexusIntellectualPropertyView["protection"];
  publicationType?: NexusPublicationView["type"];
  quartile?: NonNullable<NexusPublicationView["quartile"]> | null;
  registrationNumber?: string;
  reportedQuarter: NexusEvaluationQuarter | null;
  year: number | null;
};

/** One linked official record, ready to display as is. */
export type MonitoringRecordView = {
  /** Values that can be corrected from Monitoring. */
  correction: MonitoringRecordCorrectionSnapshot;
  /** Date of the event; empty when the source has not recorded it. */
  businessDateLabel: string | null;
  /**
   * Whether this record helps form the indicator's achievement, with the reason when it does not.
   * The reason is a sentence for users, not a rule identifier.
   */
  counting: {
    label: string;
    reason: string | null;
    state: NexusCountingState;
    tone: MonitoringTone;
  };
  evidenceLabel: string;
  evidenceTone: MonitoringTone;
  evidenceUrl: string | null;
  evidenceNote: string | null;
  houseHref: string;
  linkNote: string;
  provenance: readonly {
    source: string;
    identifier: string;
    capturedAt: string;
    note?: string;
  }[];
  /** Empty when the server has not served the record's review decision. */
  review?: {
    decision: string;
    note: string;
    reviewedAt: string;
    reviewer: string;
  };
  /** Official data home of the record; may differ from the indicator's main home. */
  houseLabel: string;
  id: string;
  /** Key fields of the record per its data home. */
  metadata: readonly MonitoringRecordField[];
  publicId: string;
  quality: OfficialRecordQuality;
  quarter: NexusEvaluationQuarter | null;
  /** Basis of the record's quarter: business date or reported quarter. */
  quarterBasis: NexusMonitoringQuarterBasis | null;
  quarterLabel: string | null;
  /** Where the reported quarter value came from, if any. */
  reportedQuarterSource: string | null;
  subtitle: string;
  title: string;
  /** Time the record was last updated in the Official Data home. */
  updatedAt: string;
};

/** Previous or next indicator in the same domain. */
export type MonitoringIndicatorNeighbour = {
  href: string;
  id: NexusKmIndicatorId;
  label: string;
};

export type MonitoringIndicatorView = {
  /**
   * Distribution specific to this indicator; `null` when its official records carry no dimension
   * that adds information beyond the achievement figure.
   */
  analytics: MonitoringBreakdownView | null;
  /** Name of the date that sets a record's quarter. */
  businessDateLabel: string;
  calculation: string;
  category: NexusKmIndicatorCategory;
  /** Linked records compared with the records actually counted. */
  counting: MonitoringCountingView;
  definition: string;
  /** Achievement minus target; a negative value means still short. */
  difference: number | null;
  domainHref: string;
  /** Evidence requirement per the workbook; empty when the column is not filled. */
  evidenceValue: string | null;
  houseHref: string;
  houseLabel: string;
  id: NexusKmIndicatorId;
  label: string;
  next: MonitoringIndicatorNeighbour | null;
  period: NexusEvaluationPeriodId;
  previous: MonitoringIndicatorNeighbour | null;
  progressPercent: number | null;
  purpose: string;
  quarterly: MonitoringQuarterlyView;
  realization: number | null;
  records: readonly MonitoringRecordView[];
  status: NexusIndicatorStatus;
  statusLabel: string;
  statusTone: MonitoringTone;
  target: number | null;
  targetLiteral: string | null;
  /** Target version in force; `0` means the period target is not set yet. */
  targetVersion: number;
  /** Why the achievement cannot be computed yet; empty when it is computed. */
  unavailableReason: string | null;
  unit: string | null;
};

const evidenceTones: Record<NexusMonitoringEvidenceState, MonitoringTone> = {
  internal: "neutral",
  public: "success",
  unrecorded: "waiting",
};

function quarterPoints(
  counts: Record<NexusEvaluationQuarter, number>,
): readonly MonitoringQuarterPoint[] {
  return nexusQuarters.map((quarter) => ({
    id: quarter,
    label: nexusQuarterLabels[quarter],
    rangeLabel: nexusQuarterRangeLabels[quarter],
    value: counts[quarter],
  }));
}

function quarterlyView(
  measurement: NexusIndicatorMeasurement,
): MonitoringQuarterlyView {
  const { quarterly } = measurement;
  if (!quarterly.available) {
    return {
      available: false,
      field: quarterly.field,
      reason: quarterly.reason,
    };
  }

  return {
    available: true,
    field: quarterly.field,
    points: quarterPoints(quarterly.counts),
    undated: quarterly.undated,
  };
}

/** Fields shown only when the source fills them. */
function optionalField(
  label: string,
  value: string | number | undefined,
  wide = false,
): readonly MonitoringRecordField[] {
  const text = typeof value === "number" ? String(value) : value?.trim();
  return text ? [{ label, value: text, wide }] : [];
}

/** Core fields always shown even when empty, so their absence is visible. */
function requiredField(
  label: string,
  value: string | number | undefined,
  wide = false,
): MonitoringRecordField {
  const text = typeof value === "number" ? String(value) : value?.trim();
  return { label, value: text || "Belum tercatat", wide };
}

function publicationFields(
  publication: NexusPublicationView,
): readonly MonitoringRecordField[] {
  return [
    requiredField("Penulis", publicationAuthorNames(publication), true),
    requiredField("Nama jurnal / prosiding", publication.venue, true),
    requiredField(
      "Jenis publikasi",
      publicationsText("id").types[publication.type],
    ),
    requiredField("Tahun terbit", publication.year),
    requiredField(
      "Kuartil jurnal",
      publicationQuartileLabel(publicationsText("id"), publication),
    ),
    ...optionalField("DOI", publication.doi),
    ...(publication.citations === null
      ? []
      : [
          {
            label: publication.citationProvider
              ? `Sitasi (${publication.citationProvider})`
              : "Sitasi",
            value: String(publication.citations),
          },
        ]),
  ];
}

function activityFields(
  activity: NexusActivityView,
): readonly MonitoringRecordField[] {
  return [
    requiredField("Jenis kegiatan", activitiesText("id").kinds[activity.kind]),
    requiredField("Kelompok", activitiesText("id").groups[activity.group]),
    requiredField("Pihak utama", activity.primaryParty, true),
    requiredField("Unit pemilik", activity.ownerUnit),
    requiredField(
      "Status rekam",
      activitiesText("id").statuses[activity.recordStatus],
    ),
    ...optionalField("Penyelenggara", activity.organization),
    ...optionalField("Lokasi", activity.location),
    ...optionalField("Pendanaan", activity.funding),
    ...optionalField("Nomor referensi", activity.referenceNumber),
  ];
}

function intellectualPropertyFields(
  record: NexusIntellectualPropertyView,
): readonly MonitoringRecordField[] {
  return [
    requiredField(
      "Jenis perlindungan",
      intellectualPropertyText("id").protections[record.protection],
    ),
    requiredField("Pencipta", intellectualPropertyCreatorNames(record), true),
    requiredField("Nomor pencatatan", record.registrationNumber),
    requiredField("Lembaga pencatatan", record.registry),
    requiredField("Tahun", record.year),
  ];
}

function contractFields(
  contract: NexusContractProposalView,
): readonly MonitoringRecordField[] {
  const period =
    contract.contractStart && contract.contractEnd
      ? `${contract.contractStart} – ${contract.contractEnd}`
      : contract.contractStart;

  return [
    requiredField("Jenis", contractProposalsText("id").kinds[contract.kind]),
    requiredField(
      "Kelompok",
      contractProposalsText("id").groups[contract.group],
    ),
    requiredField(
      "Pihak utama",
      contractProposalPrimaryParty(contract) ?? undefined,
      true,
    ),
    requiredField("Unit pemilik", contract.ownerUnit),
    requiredField(
      "Status rekam",
      contractProposalsText("id").statuses[contract.recordStatus],
    ),
    ...optionalField("Skema", contract.scheme),
    ...optionalField("Pemberi dana", contract.funder),
    ...optionalField("Periode kontrak", period),
    ...optionalField("Nomor referensi", contract.referenceNumber),
  ];
}

function academicFields(
  academic: NexusAcademicView,
): readonly MonitoringRecordField[] {
  return [
    requiredField("Kegiatan", academicText("id").activities[academic.activity]),
    requiredField(
      "Pembimbing",
      academicMentorNames(academicText("id"), academic),
      true,
    ),
    requiredField("Kode peserta", academic.participantCode),
    requiredField("Tahun", academic.year),
    ...optionalField("Program studi", academic.programStudy),
    ...optionalField("Durasi", academic.duration),
  ];
}

/**
 * Key fields of a record per its data home. The list is built per family because the meaningful
 * fields differ; Monitoring only re-displays official record values and never builds new ones.
 */
function recordMetadata(
  record: NexusMonitoringRecord,
): readonly MonitoringRecordField[] {
  switch (record.family) {
    case "publications":
      return publicationFields(record.publication);
    case "activities":
      return activityFields(record.activity);
    case "intellectual-property":
      return intellectualPropertyFields(record.intellectualProperty);
    case "contracts":
      return contractFields(record.contract);
    default:
      return academicFields(record.academic);
  }
}

function businessDateKey(record: NexusMonitoringRecord): string | null {
  switch (record.family) {
    case "publications":
      return "publicationDate";
    case "intellectual-property":
      return "submissionDate";
    case "contracts":
      return record.contract.group === "proposal"
        ? "submissionDate"
        : "contractStart";
    case "activities":
      return activityUsesSubmissionDate(record.activity)
        ? "submissionDate"
        : "eventDate";
    default:
      return null;
  }
}

function correctionSnapshot(
  record: NexusMonitoringRecord,
): MonitoringRecordCorrectionSnapshot {
  const { businessDate } = record;
  const base = {
    businessDateField: record.family === "academic" ? null : businessDate.field,
    businessDateIso:
      businessDate.available && businessDate.precision === "tanggal"
        ? businessDate.iso
        : "",
    businessDateKey: businessDateKey(record),
    businessDateNote:
      businessDate.available && businessDate.precision === "bulan"
        ? `Sumber mencatat ${businessDate.label}; hari belum tercatat.`
        : null,
    family: record.family,
    kmIds: record.kmIds,
    reportedQuarter: record.reportedQuarter ?? null,
    year: record.sourceYear ?? null,
  };

  if (record.family === "publications") {
    return {
      ...base,
      publicationType: record.publication.type,
      quartile: record.publication.quartile ?? null,
    };
  }
  if (record.family === "intellectual-property") {
    return {
      ...base,
      protection: record.intellectualProperty.protection,
      registrationNumber: record.intellectualProperty.registrationNumber ?? "",
    };
  }
  return base;
}

const countingTones: Record<NexusCountingState, MonitoringTone> = {
  counted: "success",
  "needs-verification": "waiting",
  "not-counted": "neutral",
};

function recordView(
  assessed: NexusAssessedRecord,
  indicatorId: NexusKmIndicatorId,
  period: NexusEvaluationPeriodId,
): MonitoringRecordView {
  const { counting, record } = assessed;
  const { businessDate } = record;
  const quarterBasis = monitoringRecordQuarterBasis(record, period);
  const quarter = quarterBasis?.quarter ?? null;
  const source =
    record.family === "publications"
      ? record.publication
      : record.family === "activities"
        ? record.activity
        : record.family === "contracts"
          ? record.contract
          : record.family === "academic"
            ? record.academic
            : record.intellectualProperty;
  const rawUrl =
    record.family === "publications"
      ? record.publication.publisherUrl
      : record.family === "intellectual-property"
        ? record.intellectualProperty.documentUrl
        : "evidenceUrl" in source
          ? source.evidenceUrl
          : undefined;
  const evidenceUrl =
    record.evidenceState === "public" &&
    typeof rawUrl === "string" &&
    /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : null;
  const evidenceNote =
    "evidenceNote" in source
      ? source.evidenceNote
      : "documentNote" in source
        ? source.documentNote
        : null;

  return {
    businessDateLabel: businessDate.available ? businessDate.label : null,
    correction: correctionSnapshot(record),
    counting: {
      label: nexusCountingLabels[counting.state],
      reason: counting.state === "counted" ? null : counting.reason,
      state: counting.state,
      tone: countingTones[counting.state],
    },
    evidenceLabel: record.evidenceLabel,
    evidenceTone: evidenceTones[record.evidenceState],
    evidenceUrl,
    evidenceNote: typeof evidenceNote === "string" ? evidenceNote : null,
    houseHref: record.house.href,
    linkNote:
      source.kmLinks.find((link) => link.indicator.id === indicatorId)?.note ??
      "Kaitan indikator tercatat pada rekam resmi.",
    provenance: source.provenance,
    review: source.review,
    houseLabel: record.house.label,
    id: record.id,
    metadata: recordMetadata(record),
    publicId: record.publicId,
    quality: record.quality,
    quarter,
    quarterBasis: quarterBasis?.basis ?? null,
    quarterLabel:
      quarterBasis !== null
        ? quarterBasis.basis === "dilaporkan"
          ? `${nexusQuarterLabels[quarterBasis.quarter]} · dilaporkan`
          : nexusQuarterLabels[quarterBasis.quarter]
        : businessDate.available
          ? "Di luar tahun evaluasi"
          : "Belum terpetakan",
    reportedQuarterSource: record.reportedQuarterSource ?? null,
    subtitle: record.subtitle,
    title: record.title,
    updatedAt: record.updatedAt,
  };
}

/**
 * Neighbouring indicators in the same domain, in KM registry order, the same as the domain overview
 * table.
 */
function neighbours(
  category: NexusKmIndicatorCategory,
  id: NexusKmIndicatorId,
  period: NexusEvaluationPeriodId,
): {
  next: MonitoringIndicatorNeighbour | null;
  previous: MonitoringIndicatorNeighbour | null;
} {
  const siblings = nexusCategoryEvaluations(category);
  const index = siblings.findIndex(
    (evaluation) => evaluation.indicator.id === id,
  );

  const at = (position: number): MonitoringIndicatorNeighbour | null => {
    const evaluation = siblings[position];
    if (!evaluation) return null;

    return {
      href: nexusMonitoringPeriodHref(
        nexusIndicatorHref(evaluation.indicator.id),
        period,
      ),
      id: evaluation.indicator.id,
      label: evaluation.indicator.label,
    };
  };

  return { next: at(index + 1), previous: at(index - 1) };
}

/**
 * Detail of one KM indicator. All figures come from the same measurement as the domain overview,
 * and the record list holds the records that really form the achievement, not a copy of the
 * official data home.
 */
/**
 * Distribution specific to one indicator. Only indicators whose official records carry a meaningful
 * dimension have one. For the others no second chart is given on purpose: the deciding field is
 * free text, identical for all records, or not recorded, so the chart would only repeat the
 * achievement figure.
 */
function indicatorBreakdown(
  measurement: NexusIndicatorMeasurement,
): MonitoringBreakdownView | null {
  const { contributing } = measurement;
  const indicatorId = measurement.evaluation.indicator.id;

  if (indicatorId === "KM-14") {
    return buildBreakdown(
      "kuartil-jurnal",
      "Kuartil Jurnal yang Dihitung",
      "Kuartil jurnal rekam resmi yang membentuk realisasi indikator ini. Kuartil adalah pemeringkatan reputasi jurnal, bukan triwulan evaluasi.",
      "rekam",
      "rekam",
      contributing.map((record) =>
        record.family === "publications"
          ? record.publication.quartile
          : undefined,
      ),
      (value, percent) => `${value} rekam · ${percent}%`,
    );
  }

  if (indicatorId === "KM-13") {
    return buildBreakdown(
      "bentuk-karya",
      "Bentuk Karya yang Dihitung",
      "Bentuk karya rekam resmi yang membentuk realisasi indikator ini. Definisinya mencakup jurnal bereputasi selain Q1/Q2 beserta book chapter, sehingga bentuk karyanya memang beragam.",
      "rekam",
      "rekam",
      contributing.map((record) =>
        record.family === "publications"
          ? publicationsText("id").types[record.publication.type]
          : undefined,
      ),
      (value, percent) => `${value} rekam · ${percent}%`,
    );
  }

  return null;
}

export function buildIndicatorView(
  indicatorId: NexusKmIndicatorId,
  input: NexusMonitoringInput,
): MonitoringIndicatorView | undefined {
  const measurement = measureIndicator(indicatorId, input);
  if (!measurement) return undefined;

  const { period } = input;
  const { evaluation } = measurement;
  const { category, id, label } = evaluation.indicator;
  const house = nexusMonitoringSourceHouses[evaluation.sourceFamily];
  const { next, previous } = neighbours(category, id, period);
  const counted =
    measurement.linked.length -
    measurement.notCounted -
    measurement.needsVerification;

  return {
    analytics: indicatorBreakdown(measurement),
    businessDateLabel: evaluation.businessDateLabel,
    calculation: evaluation.calculation,
    category,
    counting: buildCountingView({
      counted,
      linked: measurement.linked.length,
      needsVerification: measurement.needsVerification,
      notCounted: measurement.notCounted,
    }),
    definition: evaluation.definition,
    difference: measurement.difference,
    domainHref: nexusMonitoringPeriodHref(nexusDomainHref(category), period),
    evidenceValue: evaluation.evidence.value,
    houseHref: house.href,
    houseLabel: house.label,
    id,
    label,
    next,
    period: measurement.period,
    previous,
    progressPercent:
      measurement.progress === null
        ? null
        : Math.round(measurement.progress * 100),
    purpose: evaluation.purpose,
    quarterly: quarterlyView(measurement),
    realization: measurement.realization,
    records: measurement.linked.map((assessed) =>
      recordView(assessed, id, period),
    ),
    status: measurement.status,
    statusLabel: nexusIndicatorStatusLabels[measurement.status],
    statusTone: nexusIndicatorStatusTones[measurement.status],
    target: measurement.target.value,
    targetLiteral: measurement.target.literal,
    targetVersion: measurement.target.version,
    unavailableReason:
      evaluation.realization.kind === "unavailable"
        ? evaluation.realization.reason
        : null,
    unit: evaluation.unit,
  };
}
