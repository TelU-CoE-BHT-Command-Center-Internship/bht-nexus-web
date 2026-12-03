import type {
  NexusKmIndicatorCategory,
  NexusKmIndicatorId,
} from "@data/content/nexus-km-indicators";
import {
  type NexusMonitoringEligibility,
  resolveRecordEligibility,
} from "@/components/nexus-monitoring/nexus-monitoring-eligibility";
import {
  type NexusEvaluationPeriodId,
  type NexusIndicatorEvaluation,
  type NexusIndicatorTarget,
  type NexusMonitoringSourceFamily,
  nexusCategoryEvaluations,
  nexusEvaluations,
  nexusIndicatorEvaluation,
  nexusMonitoringSourceHouses,
} from "@/components/nexus-monitoring/nexus-monitoring-evaluation";
import type { NexusEvaluationQuarter } from "@/components/nexus-monitoring/nexus-monitoring-quarter";
import {
  monitoringRecordQuarter,
  type NexusMonitoringRecord,
  resolveRecordPeriod,
} from "@/components/nexus-monitoring/nexus-monitoring-sources";
import type { NexusMonitoringTargetLookup } from "@/components/nexus-monitoring/nexus-monitoring-targets";

/**
 * Input of one Monitoring measurement: the measured period, the official records in force in the
 * session and the target of that period. No measurement function reads data by itself, so all pages
 * share one truth.
 */
export type NexusMonitoringInput = {
  period: NexusEvaluationPeriodId;
  records: readonly NexusMonitoringRecord[];
  targets: NexusMonitoringTargetLookup;
};

/**
 * Fully objective indicator state. Thresholds like "on track" or "at risk" are not used because the
 * KM 2026 workbook sets no pace rule; adding them would invent a judgement.
 */
export type NexusIndicatorStatus =
  | "belum-ada-realisasi"
  | "belum-dapat-dihitung"
  | "belum-tercapai"
  | "target-belum-tersedia"
  | "tercapai";

export type NexusIndicatorStatusTone =
  | "danger"
  | "neutral"
  | "success"
  | "waiting";

export const nexusIndicatorStatusLabels: Record<NexusIndicatorStatus, string> =
  {
    "belum-ada-realisasi": "Belum ada realisasi",
    "belum-dapat-dihitung": "Belum dapat dihitung",
    "belum-tercapai": "Belum tercapai",
    "target-belum-tersedia": "Target belum tersedia",
    tercapai: "Tercapai",
  };

export const nexusIndicatorStatusTones: Record<
  NexusIndicatorStatus,
  NexusIndicatorStatusTone
> = {
  "belum-ada-realisasi": "neutral",
  "belum-dapat-dihitung": "neutral",
  "belum-tercapai": "waiting",
  "target-belum-tersedia": "neutral",
  tercapai: "success",
};

/**
 * State of one official record against one indicator's achievement in one period. A linked record
 * is not necessarily counted: its year can be outside the period, the indicator's rule may not be
 * met, or the deciding field is not recorded. The three are kept apart so the gap between linked
 * records and achievement can always be explained.
 */
export type NexusRecordCountingStatus =
  | { state: "counted" }
  | { reason: string; state: "needs-verification" }
  | { reason: string; state: "not-counted" };

export type NexusCountingState = NexusRecordCountingStatus["state"];

export const nexusCountingLabels: Record<NexusCountingState, string> = {
  counted: "Dihitung",
  "needs-verification": "Perlu verifikasi",
  "not-counted": "Belum dihitung",
};

/** One linked official record with the reason it is counted or not. */
export type NexusAssessedRecord = {
  counting: NexusRecordCountingStatus;
  eligibility: NexusMonitoringEligibility;
  record: NexusMonitoringRecord;
};

export type NexusQuarterBreakdown =
  | {
      available: true;
      counts: Record<NexusEvaluationQuarter, number>;
      field: string;
      /** Counted records whose date is not recorded, so they fall outside the four quarters. */
      undated: number;
    }
  | { available: false; field: string; reason: string };

export type NexusIndicatorMeasurement = {
  /** `false` when the achievement source is not modelled at all. */
  computable: boolean;
  /** Official records that really form this indicator's achievement. */
  contributing: readonly NexusMonitoringRecord[];
  /** Achievement minus target; `null` when either is missing. */
  difference: number | null;
  evaluation: NexusIndicatorEvaluation;
  /** All linked records, including those not counted, with their reasons. */
  linked: readonly NexusAssessedRecord[];
  needsVerification: number;
  notCounted: number;
  period: NexusEvaluationPeriodId;
  /** Rasio realisasi terhadap target. Nilainya boleh melebihi 1. */
  progress: number | null;
  quarterly: NexusQuarterBreakdown;
  realization: number | null;
  status: NexusIndicatorStatus;
  /** Period target in force when the measurement was made. */
  target: NexusIndicatorTarget;
};

const modeledFamilies: readonly NexusMonitoringSourceFamily[] = [
  "academic",
  "activities",
  "contracts",
  "intellectual-property",
  "publications",
];

/**
 * Official records linked to one indicator. The KM link says the record was reported on that
 * indicator; whether it forms the achievement is decided later by the period and the indicator's
 * rule. Candidates still in Review never reach here because official data homes only hold records
 * that passed.
 */
function linkedRecords(
  indicatorId: NexusKmIndicatorId,
  records: readonly NexusMonitoringRecord[],
) {
  const byPublicId = new Map<string, NexusMonitoringRecord>();

  for (const record of records) {
    if (!record.kmIds.includes(indicatorId)) continue;
    // One official record may appear only once for the same indicator.
    if (byPublicId.has(record.publicId)) continue;
    byPublicId.set(record.publicId, record);
  }

  return [...byPublicId.values()];
}

/**
 * Judges one linked record: period first, then the indicator's rule. A rule that cannot be checked
 * yet is never treated as met.
 */
function assessRecord(
  indicatorId: NexusKmIndicatorId,
  period: NexusEvaluationPeriodId,
  record: NexusMonitoringRecord,
  unavailableReason: string | null,
): NexusAssessedRecord {
  const eligibility = resolveRecordEligibility(indicatorId, record);
  const membership = resolveRecordPeriod(record, period);

  if (membership.state === "out-of-period") {
    return {
      counting: { reason: membership.reason, state: "not-counted" },
      eligibility,
      record,
    };
  }

  if (eligibility.state === "ineligible") {
    return {
      counting: { reason: eligibility.reason, state: "not-counted" },
      eligibility,
      record,
    };
  }

  if (eligibility.state === "undetermined") {
    return {
      counting: { reason: eligibility.reason, state: "needs-verification" },
      eligibility,
      record,
    };
  }

  if (unavailableReason !== null) {
    return {
      counting: { reason: unavailableReason, state: "not-counted" },
      eligibility,
      record,
    };
  }

  return { counting: { state: "counted" }, eligibility, record };
}

function quarterBreakdown(
  field: string,
  period: NexusEvaluationPeriodId,
  records: readonly NexusMonitoringRecord[],
): NexusQuarterBreakdown {
  const counts: Record<NexusEvaluationQuarter, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
  };
  let dated = 0;
  let undated = 0;
  const reasons = new Set<string>();

  for (const record of records) {
    const quarter = monitoringRecordQuarter(record, period);
    if (quarter !== null) {
      counts[quarter] += 1;
      dated += 1;
      continue;
    }
    undated += 1;
    if (!record.businessDate.available) {
      reasons.add(
        `${record.businessDate.reason} Triwulan dilaporkan juga belum tercatat.`,
      );
    }
  }

  if (dated === 0) {
    return {
      available: false,
      field,
      reason:
        records.length === 0
          ? "Belum ada rekam resmi yang membentuk realisasi indikator ini."
          : [...reasons].join(" "),
    };
  }

  return { available: true, counts, field, undated };
}

/**
 * Indicator status. A combined target like `9/1M` is recorded in the workbook but cannot be
 * compared as one number, so the indicator is declared not computable rather than without target.
 */
function resolveStatus(
  realization: number | null,
  target: NexusIndicatorTarget,
): NexusIndicatorStatus {
  if (realization === null) return "belum-dapat-dihitung";
  if (target.value === null) {
    return target.literal === null
      ? "target-belum-tersedia"
      : "belum-dapat-dihitung";
  }
  if (realization === 0) return "belum-ada-realisasi";
  return realization >= target.value ? "tercapai" : "belum-tercapai";
}

export function measureIndicator(
  indicatorId: NexusKmIndicatorId,
  input: NexusMonitoringInput,
): NexusIndicatorMeasurement | undefined {
  const evaluation = nexusIndicatorEvaluation(indicatorId);
  if (!evaluation) return undefined;
  const { period, records } = input;
  const targetDefinition = input.targets(indicatorId);

  const countable =
    evaluation.realization.kind === "record-count" &&
    modeledFamilies.includes(evaluation.sourceFamily);
  const unavailableReason = countable
    ? null
    : evaluation.realization.kind === "unavailable"
      ? evaluation.realization.reason
      : "Sumber realisasi indikator ini belum terhubung.";

  const linked = linkedRecords(indicatorId, records).map((record) =>
    assessRecord(indicatorId, period, record, unavailableReason),
  );
  const contributing = linked
    .filter((item) => item.counting.state === "counted")
    .map((item) => item.record);

  const realization = countable ? contributing.length : null;
  const target = targetDefinition.value;
  const progress =
    realization !== null && target !== null && target > 0
      ? realization / target
      : null;

  return {
    computable: countable,
    contributing,
    difference:
      realization !== null && target !== null ? realization - target : null,
    evaluation,
    linked,
    needsVerification: linked.filter(
      (item) => item.counting.state === "needs-verification",
    ).length,
    notCounted: linked.filter((item) => item.counting.state === "not-counted")
      .length,
    period,
    progress,
    quarterly: countable
      ? quarterBreakdown(evaluation.businessDateLabel, period, contributing)
      : {
          available: false,
          field: evaluation.businessDateLabel,
          reason: unavailableReason ?? "",
        },
    realization,
    status: resolveStatus(realization, targetDefinition),
    target: targetDefinition,
  };
}

function measureEvaluations(
  evaluations: readonly NexusIndicatorEvaluation[],
  input: NexusMonitoringInput,
): readonly NexusIndicatorMeasurement[] {
  return evaluations
    .map((evaluation) => measureIndicator(evaluation.indicator.id, input))
    .filter((measurement): measurement is NexusIndicatorMeasurement =>
      Boolean(measurement),
    );
}

/** Measurement of all indicators of one KM category. */
export function measureCategoryIndicators(
  category: NexusKmIndicatorCategory,
  input: NexusMonitoringInput,
): readonly NexusIndicatorMeasurement[] {
  return measureEvaluations(nexusCategoryEvaluations(category), input);
}

/** Measurement of all indicators whose evaluation metadata exists. */
export function measureMonitoredIndicators(
  input: NexusMonitoringInput,
): readonly NexusIndicatorMeasurement[] {
  return measureEvaluations(nexusEvaluations, input);
}

/**
 * Compares linked records with the records really counted in one domain. The difference answers
 * "why is the achievement smaller than the number of records", and the three numbers always add up
 * to the linked records.
 */
export type NexusMonitoringCountingSummary = {
  counted: number;
  linked: number;
  needsVerification: number;
  notCounted: number;
};

export type NexusMonitoringSummary = {
  /** Indicators whose achievement can already be compared with their target. */
  computable: number;
  /** Distinct official records that form the achievement of all counted indicators. */
  contributingRecords: number;
  counting: NexusMonitoringCountingSummary;
  measurements: readonly NexusIndicatorMeasurement[];
  notComputable: number;
  notReached: number;
  period: NexusEvaluationPeriodId;
  reached: number;
  /**
   * Share of counted indicators that reached their target, 0-1. The denominator is the computable
   * indicators, as in the Summary gauge, so both pages never state a different proportion.
   */
  reachedShare: number;
  sourceBreakdown: readonly NexusMonitoringSourceShare[];
  total: number;
};

export type NexusMonitoringSourceShare = {
  family: NexusMonitoringSourceFamily;
  href: string;
  indicators: number;
  label: string;
  records: number;
  share: number;
};

function summarize(
  measurements: readonly NexusIndicatorMeasurement[],
  period: NexusEvaluationPeriodId,
): NexusMonitoringSummary {
  const reached = measurements.filter((item) => item.status === "tercapai");
  /*
   * An indicator is counted when its achievement can really be compared with the target. Indicators
   * with a known achievement but no target also enter here, so cards, gauge and achievement bars
   * state the same state for the same indicator.
   */
  const notComputable = measurements.filter(
    (item) =>
      item.status === "belum-dapat-dihitung" ||
      item.status === "target-belum-tersedia",
  );
  const contributing = new Set<string>();
  const byFamily = new Map<
    NexusMonitoringSourceFamily,
    { indicators: number; records: Set<string> }
  >();
  /*
   * A record is counted once per domain even if linked to several indicators, so the three
   * comparison numbers still add up to the distinct linked records.
   */
  const linkedIds = new Set<string>();
  const countedIds = new Set<string>();
  const verifyIds = new Set<string>();

  for (const measurement of measurements) {
    const family = measurement.evaluation.sourceFamily;
    const bucket = byFamily.get(family) ?? {
      indicators: 0,
      records: new Set<string>(),
    };
    bucket.indicators += 1;
    for (const record of measurement.contributing) {
      bucket.records.add(record.publicId);
      contributing.add(record.publicId);
    }
    byFamily.set(family, bucket);

    for (const item of measurement.linked) {
      const { publicId } = item.record;
      linkedIds.add(publicId);
      if (item.counting.state === "counted") countedIds.add(publicId);
      else if (item.counting.state === "needs-verification") {
        verifyIds.add(publicId);
      }
    }
  }

  const totalRecords = [...byFamily.values()].reduce(
    (sum, bucket) => sum + bucket.records.size,
    0,
  );
  const sourceBreakdown = [...byFamily.entries()]
    .map(([family, bucket]) => ({
      family,
      href: nexusMonitoringSourceHouses[family].href,
      indicators: bucket.indicators,
      label: nexusMonitoringSourceHouses[family].label,
      records: bucket.records.size,
      share: totalRecords === 0 ? 0 : bucket.records.size / totalRecords,
    }))
    .sort((first, second) => second.records - first.records);

  const computable = measurements.length - notComputable.length;
  // A record already counted on one indicator is no longer counted as awaiting verification on
  // another.
  const needsVerification = [...verifyIds].filter(
    (id) => !countedIds.has(id),
  ).length;

  return {
    computable,
    contributingRecords: contributing.size,
    counting: {
      counted: countedIds.size,
      linked: linkedIds.size,
      needsVerification,
      notCounted: linkedIds.size - countedIds.size - needsVerification,
    },
    measurements,
    notComputable: notComputable.length,
    notReached: computable - reached.length,
    period,
    reached: reached.length,
    reachedShare: computable === 0 ? 0 : reached.length / computable,
    sourceBreakdown,
    total: measurements.length,
  };
}

/** Achievement summary of one KM category in one evaluation period. */
export function summarizeCategory(
  category: NexusKmIndicatorCategory,
  input: NexusMonitoringInput,
): NexusMonitoringSummary {
  return summarize(measureCategoryIndicators(category, input), input.period);
}
