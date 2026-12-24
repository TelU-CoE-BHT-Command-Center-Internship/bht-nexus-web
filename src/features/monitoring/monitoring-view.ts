import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import { formatRupiah } from "@/lib/rupiah";
import { MONITORING_STATUS } from "@/shared/content/monitoring-workbook";
import type {
  NexusKmIndicatorCategory,
  NexusKmIndicatorId,
} from "@/shared/content/nexus-km-indicators";
import { metadataCompletionResolvedValue } from "@/shared/metadata-completion/metadata-completion-model";
import { metadataCompletionText } from "@/shared/metadata-completion/metadata-completion-text";
import {
  academicMentorNames,
  type NexusAcademicView,
} from "@/shared/official-records/academic-content";
import { academicText } from "@/shared/official-records/academic-text";
import type { NexusActivityView } from "@/shared/official-records/activities-content";
import { activitiesText } from "@/shared/official-records/activities-text";
import {
  contractProposalPrimaryParty,
  type NexusContractProposalView,
} from "@/shared/official-records/contract-proposals-content";
import { contractProposalsText } from "@/shared/official-records/contract-proposals-text";
import {
  intellectualPropertyCreatorNames,
  type NexusIntellectualPropertyView,
} from "@/shared/official-records/intellectual-property-content";
import { intellectualPropertyText } from "@/shared/official-records/intellectual-property-text";
import {
  kmCategoryLabel,
  kmIndicatorLabel,
  monitoringCoreText,
} from "@/shared/official-records/monitoring-core-text";
import {
  type MonitoringNumberFormat,
  type MonitoringRealizationMode,
  type NexusEvaluationPeriodId,
  type NexusMonitoringSourceFamily,
  nexusCategoryEvaluations,
  nexusDomainHref,
  nexusEvaluationText,
  nexusIndicatorHref,
  nexusMonitoringSourceHouse,
} from "@/shared/official-records/monitoring-evaluation";
import {
  type NexusEvaluationQuarter,
  nexusQuarterLabels,
  nexusQuarterRangeLabel,
  nexusQuarters,
} from "@/shared/official-records/monitoring-quarter";
import { activityUsesSubmissionDate } from "@/shared/official-records/official-record-corrections";
import type { OfficialRecordQuality } from "@/shared/official-records/official-records-text";
import {
  type NexusPublicationView,
  publicationAuthorNames,
  publicationQuartileLabel,
} from "@/shared/official-records/publications-content";
import { publicationsText } from "@/shared/official-records/publications-text";
import {
  measureIndicator,
  type NexusAssessedRecord,
  type NexusCountingState,
  type NexusIndicatorMeasurement,
  type NexusIndicatorStatus,
  type NexusMonitoringCountingSummary,
  type NexusMonitoringInput,
  nexusCountingLabel,
  nexusIndicatorStatusLabel,
  nexusIndicatorStatusTones,
  summarizeCategory,
} from "./monitoring-measurement";
import { nexusMonitoringPeriodHref } from "./monitoring-period";
import {
  monitoringRecordQuarterBasis,
  type NexusMonitoringEvidenceState,
  type NexusMonitoringQuarterBasis,
  type NexusMonitoringRecord,
} from "./monitoring-sources";
import type { MonitoringTone } from "./monitoring-ui";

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
  numberFormat: MonitoringNumberFormat;
  /** Ratio of achievement to target in percent; may exceed 100. */
  progressPercent: number | null;
  realization: number | null;
  status: NexusIndicatorStatus;
  statusLabel: string;
  statusTone: MonitoringTone;
  target: number | null;
  /** Target text as written when the workbook has no single number. */
  targetLiteral: string | null;
  unit: string | null;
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
  numberFormat: MonitoringNumberFormat;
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
  /** Localized domain name used in all overview text. */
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
  locale: Locale,
): MonitoringIndicatorSummary {
  const { evaluation } = measurement;
  const evalText = nexusEvaluationText(evaluation.indicator.id, locale);
  const house = nexusMonitoringSourceHouse(evaluation.sourceFamily, locale);

  return {
    detailHref: nexusMonitoringPeriodHref(
      nexusIndicatorHref(evaluation.indicator.id, locale),
      measurement.period,
    ),
    houseHref: house.href,
    houseLabel: house.label,
    id: evaluation.indicator.id,
    label: kmIndicatorLabel(evaluation.indicator.id, locale),
    number: evaluation.indicator.number,
    numberFormat: evalText.numberFormat,
    progressPercent:
      measurement.progress === null
        ? null
        : Math.round(measurement.progress * 100),
    realization: measurement.realization,
    status: measurement.status,
    statusLabel: nexusIndicatorStatusLabel(measurement.status, locale),
    statusTone: nexusIndicatorStatusTones[measurement.status],
    target: measurement.target.value,
    targetLiteral: measurement.target.literal,
    unit: evalText.unit,
  };
}

/**
 * Indicators whose achievement is still below target, largest gap first. This answers "which is
 * furthest from its own target", not how fast it is progressing.
 */
function targetGaps(
  indicators: readonly MonitoringIndicatorSummary[],
  locale: Locale,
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
          numberFormat: indicator.numberFormat,
          progressPercent: indicator.progressPercent,
          realization,
          target,
        },
      ];
    })
    .sort(
      (first, second) =>
        second.gap - first.gap ||
        first.id.localeCompare(second.id, INTL_LOCALE[locale], {
          numeric: true,
        }),
    );
}

/**
 * Explains why some indicators cannot be computed yet. The reason comes from the source itself
 * (target not recorded, combined target that cannot be compared as one number, or a value that is
 * not a record count), so the state is never a label without explanation.
 */
function computabilityNotes(
  measurements: readonly NexusIndicatorMeasurement[],
  locale: Locale,
): readonly string[] {
  const { view } = monitoringCoreText(locale);
  const notes: string[] = [];

  const withoutTarget = measurements
    .filter(
      (measurement) =>
        measurement.status === MONITORING_STATUS.targetUnavailable,
    )
    .map((measurement) => measurement.evaluation.indicator.id);
  if (withoutTarget.length > 0) {
    notes.push(
      fill(view.computabilityWithoutTarget, {
        ids: withoutTarget.join(", "),
      }),
    );
  }

  for (const measurement of measurements) {
    const { evaluation, target } = measurement;
    if (target.value === null && target.literal !== null) {
      notes.push(
        fill(view.computabilityLiteralTarget, {
          id: evaluation.indicator.id,
          literal: target.literal,
        }),
      );
    }
    if (evaluation.realization.kind === "unavailable") {
      const reason =
        nexusEvaluationText(evaluation.indicator.id, locale)
          .unavailableReason ?? evaluation.realization.reason;
      notes.push(
        fill(view.computabilityUnavailable, {
          id: evaluation.indicator.id,
          reason,
        }),
      );
    }
  }

  return notes;
}

function indicatorRange(
  indicators: readonly MonitoringIndicatorSummary[],
  locale: Locale,
) {
  const { view } = monitoringCoreText(locale);
  const first = indicators[0];
  const last = indicators[indicators.length - 1];
  if (!first || !last) return view.indicatorRangeEmpty;
  return first.id === last.id
    ? first.id
    : fill(view.indicatorRangeTemplate, { first: first.id, last: last.id });
}

/**
 * Form of an official record per its data home. Each family uses its own closed vocabulary (work
 * form, activity type, contract type, protection form, academic activity form), so values always
 * come from a list the source knows, not free text.
 */
function recordFormLabel(record: NexusMonitoringRecord, locale: Locale) {
  switch (record.family) {
    case "publications":
      return publicationsText(locale).types[record.publication.type];
    case "activities":
      return activitiesText(locale).kinds[record.activity.kind];
    case "intellectual-property":
      return intellectualPropertyText(locale).protections[
        record.intellectualProperty.protection
      ];
    case "contracts":
      return contractProposalsText(locale).kinds[record.contract.kind];
    default:
      return academicText(locale).activities[record.academic.activity];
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
  locale: Locale,
  /**
   * Label of each slice. The centred shape states the record count here because the value column at
   * the right edge is omitted, so the number stays readable as text and not only implied by ring
   * size.
   */
  detail: (value: number, percent: number, population: number) => string = (
    _value,
    percent,
    population,
  ) =>
    fill(monitoringCoreText(locale).view.breakdownDetailTemplate, {
      percent,
      population,
      unitLabel,
    }),
): MonitoringBreakdownView | null {
  if (values.length === 0) return null;

  const { view } = monitoringCoreText(locale);
  const counts = new Map<string, number>();
  for (const value of values) {
    const key = value?.trim() || view.breakdownUnclassified;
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
        first.label.localeCompare(second.label, INTL_LOCALE[locale]),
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

function buildCountingView(
  counting: NexusMonitoringCountingSummary,
  locale: Locale,
): MonitoringCountingView {
  const { view } = monitoringCoreText(locale);
  const values: Record<NexusCountingState, number> = {
    counted: counting.counted,
    "needs-verification": counting.needsVerification,
    "not-counted": counting.notCounted,
  };
  const { linked } = counting;

  return {
    items: countingOrder.map((state) => ({
      detail: view.countingDetails[state],
      id: state,
      label: nexusCountingLabel(state, locale),
      share: linked === 0 ? 0 : values[state] / linked,
      value: values[state],
    })),
    linked,
    summary:
      linked === 0
        ? view.countingSummaryEmpty
        : fill(view.countingSummaryTemplate, {
            counted: counting.counted,
            linked,
          }),
  };
}

export function buildDomainView(
  category: NexusKmIndicatorCategory,
  input: NexusMonitoringInput,
  locale: Locale,
): MonitoringDomainView {
  const { view } = monitoringCoreText(locale);
  const categoryLabel = kmCategoryLabel(category, locale);
  const summary = summarizeCategory(category, input, locale);
  const indicators = summary.measurements.map((measurement) =>
    indicatorSummary(measurement, locale),
  );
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
    counting: buildCountingView(summary.counting, locale),
    recordForms: buildBreakdown(
      "bentuk-rekam",
      view.recordFormsTitle,
      fill(view.recordFormsDescription, { category: categoryLabel }),
      view.recordUnitLabel,
      view.recordUnitLabel,
      [...contributingByPublicId.values()].map((record) =>
        recordFormLabel(record, locale),
      ),
      locale,
    ),
    gaps: targetGaps(indicators, locale),
    indicators,
    indicatorRange: indicatorRange(indicators, locale),
    label: categoryLabel,
    notComputable: summary.notComputable,
    notes: computabilityNotes(summary.measurements, locale),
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
  funding?: string;
  kmIds: readonly NexusKmIndicatorId[];
  partner?: string;
  protection?: NexusIntellectualPropertyView["protection"];
  publicationType?: NexusPublicationView["type"];
  quartile?: NonNullable<NexusPublicationView["quartile"]> | null;
  referenceNumber?: string;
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
  /** The review recorded that this evidence does not exist or does not apply. */
  evidenceAnswered: boolean;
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
  categoryLabel: string;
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
  numberFormat: MonitoringNumberFormat;
  realizationMode: MonitoringRealizationMode;
  unit: string | null;
};

const evidenceTones: Record<NexusMonitoringEvidenceState, MonitoringTone> = {
  internal: "neutral",
  public: "success",
  unrecorded: "waiting",
};

function quarterPoints(
  counts: Record<NexusEvaluationQuarter, number>,
  locale: Locale,
): readonly MonitoringQuarterPoint[] {
  return nexusQuarters.map((quarter) => ({
    id: quarter,
    label: nexusQuarterLabels[quarter],
    rangeLabel: nexusQuarterRangeLabel(quarter, locale),
    value: counts[quarter],
  }));
}

function quarterlyView(
  measurement: NexusIndicatorMeasurement,
  locale: Locale,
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
    points: quarterPoints(quarterly.counts, locale),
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
  notRecordedLabel: string,
  wide = false,
): MonitoringRecordField {
  const text = typeof value === "number" ? String(value) : value?.trim();
  return { label, value: text || notRecordedLabel, wide };
}

function publicationFields(
  publication: NexusPublicationView,
  locale: Locale,
): readonly MonitoringRecordField[] {
  const { fields, fieldNotRecorded } = monitoringCoreText(locale).view;
  const pubText = publicationsText(locale);
  return [
    // The list never carries people, so an empty value here does not mean "not recorded".
    ...optionalField(fields.authors, publicationAuthorNames(publication), true),
    requiredField(fields.venue, publication.venue, fieldNotRecorded, true),
    requiredField(
      fields.publicationType,
      pubText.types[publication.type],
      fieldNotRecorded,
    ),
    requiredField(fields.publicationYear, publication.year, fieldNotRecorded),
    requiredField(
      fields.journalQuartile,
      publicationQuartileLabel(pubText, publication),
      fieldNotRecorded,
    ),
    ...optionalField(fields.doi, publication.doi),
    ...(publication.citations === null
      ? []
      : [
          {
            label: publication.citationProvider
              ? fill(fields.citationsWithProvider, {
                  provider: publication.citationProvider,
                })
              : fields.citations,
            value: String(publication.citations),
          },
        ]),
  ];
}

function activityFields(
  activity: NexusActivityView,
  locale: Locale,
): readonly MonitoringRecordField[] {
  const { fields, fieldNotRecorded } = monitoringCoreText(locale).view;
  const actText = activitiesText(locale);
  return [
    requiredField(
      fields.activityType,
      actText.kinds[activity.kind],
      fieldNotRecorded,
    ),
    requiredField(
      fields.group,
      actText.groups[activity.group],
      fieldNotRecorded,
    ),
    requiredField(
      fields.primaryParty,
      activity.primaryParty,
      fieldNotRecorded,
      true,
    ),
    requiredField(fields.ownerUnit, activity.ownerUnit, fieldNotRecorded),
    requiredField(
      fields.recordStatus,
      actText.statuses[activity.recordStatus],
      fieldNotRecorded,
    ),
    ...optionalField(fields.organizer, activity.organization),
    ...optionalField(fields.location, activity.location),
    ...optionalField(fields.funding, activity.funding),
    ...optionalField(fields.referenceNumber, activity.referenceNumber),
  ];
}

function intellectualPropertyFields(
  record: NexusIntellectualPropertyView,
  locale: Locale,
): readonly MonitoringRecordField[] {
  const { fields, fieldNotRecorded } = monitoringCoreText(locale).view;
  return [
    requiredField(
      fields.protectionType,
      intellectualPropertyText(locale).protections[record.protection],
      fieldNotRecorded,
    ),
    requiredField(
      fields.creators,
      intellectualPropertyCreatorNames(record),
      fieldNotRecorded,
      true,
    ),
    requiredField(
      fields.registrationNumber,
      record.registrationNumber,
      fieldNotRecorded,
    ),
    requiredField(fields.registry, record.registry, fieldNotRecorded),
    requiredField(fields.year, record.year, fieldNotRecorded),
  ];
}

function contractFields(
  contract: NexusContractProposalView,
  locale: Locale,
): readonly MonitoringRecordField[] {
  const { fields, fieldNotRecorded } = monitoringCoreText(locale).view;
  const contractText = contractProposalsText(locale);
  const period =
    contract.contractStart && contract.contractEnd
      ? `${contract.contractStart} – ${contract.contractEnd}`
      : contract.contractStart;

  return [
    requiredField(
      fields.kind,
      contractText.kinds[contract.kind],
      fieldNotRecorded,
    ),
    requiredField(
      fields.group,
      contractText.groups[contract.group],
      fieldNotRecorded,
    ),
    requiredField(
      fields.primaryParty,
      contractProposalPrimaryParty(contract) ?? undefined,
      fieldNotRecorded,
      true,
    ),
    requiredField(fields.ownerUnit, contract.ownerUnit, fieldNotRecorded),
    requiredField(
      fields.recordStatus,
      contractText.statuses[contract.recordStatus],
      fieldNotRecorded,
    ),
    ...optionalField(fields.scheme, contract.scheme),
    ...optionalField(fields.funder, contract.funder),
    ...optionalField(fields.funding, formatRupiah(locale, contract.amount)),
    ...optionalField(fields.contractPeriod, period),
    ...optionalField(fields.referenceNumber, contract.referenceNumber),
  ];
}

function academicFields(
  academic: NexusAcademicView,
  locale: Locale,
): readonly MonitoringRecordField[] {
  const { fields, fieldNotRecorded } = monitoringCoreText(locale).view;
  const acadText = academicText(locale);
  return [
    requiredField(
      fields.activity,
      acadText.activities[academic.activity],
      fieldNotRecorded,
    ),
    ...optionalField(
      fields.mentors,
      academicMentorNames(acadText, academic),
      true,
    ),
    requiredField(
      fields.participantCode,
      academic.participantCode,
      fieldNotRecorded,
    ),
    requiredField(fields.year, academic.year, fieldNotRecorded),
    ...optionalField(fields.programStudy, academic.programStudy),
    ...optionalField(fields.duration, academic.duration),
  ];
}

/**
 * Key fields of a record per its data home. The list is built per family because the meaningful
 * fields differ; Monitoring only re-displays official record values and never builds new ones.
 */
function recordMetadata(
  record: NexusMonitoringRecord,
  locale: Locale,
): readonly MonitoringRecordField[] {
  switch (record.family) {
    case "publications":
      return publicationFields(record.publication, locale);
    case "activities":
      return activityFields(record.activity, locale);
    case "intellectual-property":
      return intellectualPropertyFields(record.intellectualProperty, locale);
    case "contracts":
      return contractFields(record.contract, locale);
    default:
      return academicFields(record.academic, locale);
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
  locale: Locale,
): MonitoringRecordCorrectionSnapshot {
  const { businessDate } = record;
  const { view } = monitoringCoreText(locale);
  const base = {
    businessDateField: record.family === "academic" ? null : businessDate.field,
    businessDateIso:
      businessDate.available && businessDate.precision === "tanggal"
        ? businessDate.iso
        : "",
    businessDateKey: businessDateKey(record),
    businessDateNote:
      businessDate.available && businessDate.precision === "bulan"
        ? fill(view.businessDateMonthNote, { label: businessDate.label })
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
  if (record.family === "contracts") {
    return {
      ...base,
      funding: record.contract.amount?.toString() ?? "",
      partner: record.contract.partner ?? "",
      referenceNumber: record.contract.referenceNumber ?? "",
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
  locale: Locale,
): MonitoringRecordView {
  const { view } = monitoringCoreText(locale);
  const { counting, record } = assessed;
  const { businessDate } = record;
  const quarterBasis = monitoringRecordQuarterBasis(record, period, locale);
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
  const evidenceKey =
    record.family === "publications"
      ? "publisherUrl"
      : record.family === "intellectual-property"
        ? "documentUrl"
        : "evidenceUrl";
  const evidenceAnswered = Boolean(source.resolvedMetadata?.[evidenceKey]);

  return {
    businessDateLabel: businessDate.available ? businessDate.label : null,
    correction: correctionSnapshot(record, locale),
    counting: {
      label: nexusCountingLabel(counting.state, locale),
      reason: counting.state === "counted" ? null : counting.reason,
      state: counting.state,
      tone: countingTones[counting.state],
    },
    evidenceLabel: record.evidenceLabel,
    evidenceAnswered,
    evidenceTone: evidenceAnswered
      ? "neutral"
      : evidenceTones[record.evidenceState],
    evidenceUrl,
    evidenceNote: evidenceAnswered
      ? metadataCompletionResolvedValue(
          metadataCompletionText(locale),
          source.resolvedMetadata,
          evidenceKey,
          "",
        )
      : typeof evidenceNote === "string"
        ? evidenceNote
        : null,
    houseHref: record.house.href,
    linkNote:
      source.kmLinks.find((link) => link.indicator.id === indicatorId)?.note ??
      view.linkNoteFallback,
    provenance: source.provenance,
    review: source.review,
    houseLabel: record.house.label,
    id: record.id,
    metadata: recordMetadata(record, locale),
    publicId: record.publicId,
    quality: record.quality,
    quarter,
    quarterBasis: quarterBasis?.basis ?? null,
    quarterLabel:
      quarterBasis !== null
        ? quarterBasis.basis === "dilaporkan"
          ? fill(view.quarterReportedTemplate, {
              quarter: nexusQuarterLabels[quarterBasis.quarter],
            })
          : nexusQuarterLabels[quarterBasis.quarter]
        : businessDate.available
          ? view.quarterOutOfPeriod
          : view.quarterUnmapped,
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
  locale: Locale,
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
        nexusIndicatorHref(evaluation.indicator.id, locale),
        period,
      ),
      id: evaluation.indicator.id,
      label: kmIndicatorLabel(evaluation.indicator.id, locale),
    };
  };

  return { next: at(index + 1), previous: at(index - 1) };
}

/**
 * Distribution specific to one indicator. Only indicators whose official records carry a meaningful
 * dimension have one. For the others no second chart is given on purpose: the deciding field is
 * free text, identical for all records, or not recorded, so the chart would only repeat the
 * achievement figure.
 */
function indicatorBreakdown(
  measurement: NexusIndicatorMeasurement,
  locale: Locale,
): MonitoringBreakdownView | null {
  const { contributing } = measurement;
  const indicatorId = measurement.evaluation.indicator.id;
  const { view } = monitoringCoreText(locale);

  if (indicatorId === "KM-14") {
    return buildBreakdown(
      "kuartil-jurnal",
      view.km14BreakdownTitle,
      view.km14BreakdownDescription,
      view.recordUnitLabel,
      view.recordUnitLabel,
      contributing.map((record) =>
        record.family === "publications"
          ? record.publication.quartile
          : undefined,
      ),
      locale,
      (value, percent) =>
        fill(view.indicatorBreakdownSliceDetail, { percent, value }),
    );
  }

  if (indicatorId === "KM-13") {
    return buildBreakdown(
      "bentuk-karya",
      view.km13BreakdownTitle,
      view.km13BreakdownDescription,
      view.recordUnitLabel,
      view.recordUnitLabel,
      contributing.map((record) =>
        record.family === "publications"
          ? publicationsText(locale).types[record.publication.type]
          : undefined,
      ),
      locale,
      (value, percent) =>
        fill(view.indicatorBreakdownSliceDetail, { percent, value }),
    );
  }

  return null;
}

/**
 * Detail of one KM indicator. All figures come from the same measurement as the domain overview,
 * and the record list holds the records that really form the achievement, not a copy of the
 * official data home.
 */
export function buildIndicatorView(
  indicatorId: NexusKmIndicatorId,
  input: NexusMonitoringInput,
  locale: Locale,
): MonitoringIndicatorView | undefined {
  const measurement = measureIndicator(indicatorId, input, locale);
  if (!measurement) return undefined;

  const { period } = input;
  const { evaluation } = measurement;
  const { category, id } = evaluation.indicator;
  const evalText = nexusEvaluationText(id, locale);
  const house = nexusMonitoringSourceHouse(evaluation.sourceFamily, locale);
  const { next, previous } = neighbours(category, id, period, locale);
  const counted =
    measurement.linked.length -
    measurement.notCounted -
    measurement.needsVerification;

  return {
    analytics: indicatorBreakdown(measurement, locale),
    businessDateLabel: evalText.businessDateLabel,
    calculation: evalText.calculation,
    category,
    categoryLabel: kmCategoryLabel(category, locale),
    counting: buildCountingView(
      {
        counted,
        linked: measurement.linked.length,
        needsVerification: measurement.needsVerification,
        notCounted: measurement.notCounted,
      },
      locale,
    ),
    definition: evalText.definition,
    difference: measurement.difference,
    domainHref: nexusMonitoringPeriodHref(
      nexusDomainHref(category, locale),
      period,
    ),
    evidenceValue: evalText.evidenceValue,
    houseHref: house.href,
    houseLabel: house.label,
    id,
    label: kmIndicatorLabel(id, locale),
    next,
    period: measurement.period,
    previous,
    progressPercent:
      measurement.progress === null
        ? null
        : Math.round(measurement.progress * 100),
    purpose: evalText.purpose,
    quarterly: quarterlyView(measurement, locale),
    realization: measurement.realization,
    records: measurement.linked.map((assessed) =>
      recordView(assessed, id, period, locale),
    ),
    status: measurement.status,
    statusLabel: nexusIndicatorStatusLabel(measurement.status, locale),
    statusTone: nexusIndicatorStatusTones[measurement.status],
    target: measurement.target.value,
    targetLiteral: measurement.target.literal,
    targetVersion: measurement.target.version,
    unavailableReason:
      evaluation.realization.kind === "unavailable"
        ? evalText.unavailableReason
        : null,
    numberFormat: evalText.numberFormat,
    realizationMode: evalText.realizationMode,
    unit: evalText.unit,
  };
}
