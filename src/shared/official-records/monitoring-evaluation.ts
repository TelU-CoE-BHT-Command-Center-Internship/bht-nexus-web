import { MONITORING_EVALUATION_PERIOD } from "@configs/limits";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, LOCALES, type Locale } from "@/i18n/locales";
import { workspaceHref } from "@/i18n/nexus-routes";
import {
  MONITORING_DOMAIN_SLUGS,
  MONITORING_SOURCE_ROUTES,
  MONITORING_WORKBOOK_INDICATORS,
  type MonitoringNumberFormat,
  type MonitoringRealizationMode,
  type MonitoringSourceFamily,
  type MonitoringWorkbookIndicator,
} from "@/shared/content/monitoring-workbook";
import {
  kmIndicator,
  type NexusKmIndicator,
  type NexusKmIndicatorCategory,
  type NexusKmIndicatorId,
  nexusKmIndicators,
} from "@/shared/content/nexus-km-indicators";
import {
  monitoringCoreText,
  monitoringEvaluationsText,
} from "@/shared/official-records/monitoring-core-text";

/**
 * Evaluation period identifier, an evaluation year such as `2026`. Managers add later periods from
 * KM Monitoring.
 */
export type NexusEvaluationPeriodId = string;

/** Period whose initial target comes from the KM 2026 workbook. */
export const NEXUS_EVALUATION_PERIOD: NexusEvaluationPeriodId =
  MONITORING_EVALUATION_PERIOD;

/** Official data home where the achievement of an indicator is built. */
export type NexusMonitoringSourceFamily = MonitoringSourceFamily;

export type NexusMonitoringSourceHouse = {
  family: NexusMonitoringSourceFamily;
  href: string;
  label: string;
};

export function nexusMonitoringSourceHouse(
  family: NexusMonitoringSourceFamily,
  locale: Locale,
): NexusMonitoringSourceHouse {
  return {
    family,
    href: workspaceHref(locale, MONITORING_SOURCE_ROUTES[family]),
    label: monitoringCoreText(locale).sourceHouses[family],
  };
}

/**
 * Target of an indicator in one evaluation period. The target belongs to the period, not the
 * indicator: KM-14 does not keep a target of 6 forever.
 */
export type NexusIndicatorTarget = {
  /**
   * Target text as written when the workbook has no single number, for example `9/1M` for a target
   * combining a count and a rupiah value. A combined value is never split into comparison numbers.
   */
  literal: string | null;
  /** Where the value comes from: its place in the workbook or the target version that set it. */
  reference: string;
  value: number | null;
  /** Target version in force; `0` means the period target is not set yet. */
  version: number;
};

/**
 * Value recorded in the KM 2026 workbook as is. It is a source reference, not a result computed
 * from BHT Nexus official data, so it is never used as achievement.
 */
export type NexusIndicatorWorkbookNote = {
  previousPeriodLabel: string;
  previousPeriodValue: number | null;
  quarterly: readonly (number | null)[];
  reference: string;
};

/**
 * Evidence the KM 2026 workbook asks for to prove an indicator's achievement. The `Eviden` column
 * of worksheet `List KM` exists as a header but is not filled for Research indicators. That absence
 * is stated as it is; evidence requirements are never invented.
 */
export type NexusIndicatorEvidence = {
  reference: string;
  value: string | null;
};

/**
 * How an indicator's achievement is built from official data. Most indicators are the count of
 * linked official records, but some are not a record count, for example KM-30 is internship
 * capacity, not a number of participants. The difference is stated, not forced.
 */
export type NexusIndicatorRealizationRule =
  | { kind: "record-count" }
  | { kind: "unavailable"; reason: string };

/**
 * Evaluation metadata of one indicator: unit, definition, calculation, evidence, official data
 * home, achievement rule and the business date that sets the quarter. The target is not part of it
 * because it belongs to the period.
 */
export type { MonitoringNumberFormat, MonitoringRealizationMode };

export function formatMonitoringValue(
  value: number,
  format: MonitoringNumberFormat,
  locale: Locale,
  options?: {
    includePercentSymbol?: boolean;
    signDisplay?: Intl.NumberFormatOptions["signDisplay"];
  },
): string {
  const signDisplay = options?.signDisplay ?? "auto";
  if (format === "currency_idr") {
    return new Intl.NumberFormat(INTL_LOCALE[locale], {
      currency: "IDR",
      maximumFractionDigits: 0,
      signDisplay,
      style: "currency",
    }).format(value);
  }
  const fractionDigits =
    format === "count" ? 0 : Number.isInteger(value) ? 0 : 2;
  const formatted = new Intl.NumberFormat(INTL_LOCALE[locale], {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
    signDisplay,
  }).format(value);
  if (format === "percent" && options?.includePercentSymbol !== false) {
    return `${formatted}%`;
  }
  return formatted;
}

export type NexusIndicatorEvaluation = {
  businessDateLabel: string;
  calculation: string;
  definition: string;
  evidence: NexusIndicatorEvidence;
  indicator: NexusKmIndicator;
  purpose: string;
  realization: NexusIndicatorRealizationRule;
  sourceFamily: NexusMonitoringSourceFamily;
  /** Unit per workbook; `null` when the column is not filled. */
  unit: string | null;
  workbookNote: NexusIndicatorWorkbookNote;
};

export type NexusEvaluationText = {
  businessDateLabel: string;
  calculation: string;
  definition: string;
  evidenceReference: string;
  evidenceValue: string | null;
  numberFormat: MonitoringNumberFormat;
  previousPeriodLabel: string;
  purpose: string;
  realizationMode: MonitoringRealizationMode;
  unavailableReason: string | null;
  unit: string | null;
  workbookReference: string;
};

const workbookById = new Map<NexusKmIndicatorId, MonitoringWorkbookIndicator>(
  MONITORING_WORKBOOK_INDICATORS.map((item) => [item.id, item]),
);

type EvaluationIndicatorCopy = {
  businessDateLabel: string;
  calculation: string;
  customUnit?: string;
  definition: string;
  purpose: string;
};

export function nexusEvaluationText(
  id: NexusKmIndicatorId,
  locale: Locale,
): NexusEvaluationText {
  const workbook = workbookById.get(id);
  const copy = monitoringEvaluationsText(locale);
  const indicatorCopy = (
    copy.indicators as Partial<
      Record<NexusKmIndicatorId, EvaluationIndicatorCopy>
    >
  )[id];

  if (!workbook || !indicatorCopy) {
    throw new Error(`unmonitored KM indicator: ${id}`);
  }

  const unavailableReason = workbook.hasUnavailableRealization
    ? ((copy.unavailableReasons as Partial<Record<NexusKmIndicatorId, string>>)[
        id
      ] ?? null)
    : null;

  const unit = !workbook.hasUnit
    ? null
    : workbook.hasCustomUnit
      ? (indicatorCopy.customUnit ?? copy.customUnit)
      : copy.defaultUnit;

  return {
    businessDateLabel: indicatorCopy.businessDateLabel,
    calculation: indicatorCopy.calculation,
    definition: indicatorCopy.definition,
    evidenceReference: copy.evidenceReference,
    evidenceValue: null,
    numberFormat: workbook.numberFormat ?? "count",
    previousPeriodLabel: copy.previousPeriodLabel,
    purpose: indicatorCopy.purpose,
    realizationMode: workbook.realizationMode ?? "records",
    unavailableReason,
    unit,
    workbookReference: fill(copy.workbookRowTemplate, { row: workbook.row }),
  };
}

const baseLocale = LOCALES[0];

const evaluationById = new Map<NexusKmIndicatorId, NexusIndicatorEvaluation>(
  MONITORING_WORKBOOK_INDICATORS.map((seed) => {
    const text = nexusEvaluationText(seed.id, baseLocale);
    return [
      seed.id,
      {
        businessDateLabel: text.businessDateLabel,
        calculation: text.calculation,
        definition: text.definition,
        evidence: {
          reference: text.evidenceReference,
          value: text.evidenceValue,
        },
        indicator: kmIndicator(seed.id),
        purpose: text.purpose,
        realization: text.unavailableReason
          ? { kind: "unavailable", reason: text.unavailableReason }
          : { kind: "record-count" },
        sourceFamily: seed.sourceFamily,
        unit: text.unit,
        workbookNote: {
          previousPeriodLabel: text.previousPeriodLabel,
          previousPeriodValue: seed.previousPeriodValue,
          quarterly: seed.quarterly,
          reference: text.workbookReference,
        },
      },
    ];
  }),
);

/**
 * All indicators whose evaluation metadata exists, in the order of the canonical KM registry. The
 * list is derived from the registry, not rewritten, so adding an indicator never creates two
 * truths.
 */
export const nexusEvaluations: readonly NexusIndicatorEvaluation[] =
  nexusKmIndicators
    .map((indicator) => evaluationById.get(indicator.id))
    .filter((evaluation): evaluation is NexusIndicatorEvaluation =>
      Boolean(evaluation),
    );

/** Indicators of one category whose evaluation metadata exists. */
export function nexusCategoryEvaluations(
  category: NexusKmIndicatorCategory,
): readonly NexusIndicatorEvaluation[] {
  return nexusEvaluations.filter(
    (evaluation) => evaluation.indicator.category === category,
  );
}

/**
 * KM categories that can be monitored: those with evaluation metadata for all or some indicators,
 * in KM registry order, the same as the domain picker.
 */
export const nexusMonitoredCategories: readonly NexusKmIndicatorCategory[] = [
  ...new Set(
    nexusEvaluations.map((evaluation) => evaluation.indicator.category),
  ),
];

export function nexusCategoryIsMonitored(category: NexusKmIndicatorCategory) {
  return nexusMonitoredCategories.includes(category);
}

export function nexusIndicatorEvaluation(
  id: NexusKmIndicatorId,
): NexusIndicatorEvaluation | undefined {
  return evaluationById.get(id);
}

/** Turns the route segment `km-14` into the canonical indicator ID. */
export function nexusIndicatorIdFromSlug(
  slug: string,
): NexusKmIndicatorId | undefined {
  const match = /^km-(\d{1,2})$/.exec(slug.trim().toLowerCase());
  if (!match) return undefined;

  const candidate = `KM-${Number(match[1])}` as NexusKmIndicatorId;
  return evaluationById.has(candidate) ? candidate : undefined;
}

export function nexusIndicatorSlug(id: NexusKmIndicatorId) {
  return id.toLowerCase();
}

const categoryBySlug = new Map<string, NexusKmIndicatorCategory>(
  Object.entries(MONITORING_DOMAIN_SLUGS).map(([category, slug]) => [
    slug,
    category as NexusKmIndicatorCategory,
  ]),
);

export function nexusDomainSlug(category: NexusKmIndicatorCategory) {
  return MONITORING_DOMAIN_SLUGS[category];
}

/** Turns the route segment `pengabdian-masyarakat` into the canonical category. */
export function nexusCategoryFromDomainSlug(
  slug: string,
): NexusKmIndicatorCategory | undefined {
  return categoryBySlug.get(slug.trim().toLowerCase());
}

export function monitoringHref(locale: Locale): string {
  return workspaceHref(locale, "monitoring");
}

export function nexusDomainHref(
  category: NexusKmIndicatorCategory,
  locale: Locale,
): string {
  return `${monitoringHref(locale)}/${nexusDomainSlug(category)}`;
}

export function nexusIndicatorHref(
  id: NexusKmIndicatorId,
  locale: Locale,
): string {
  const evaluation = evaluationById.get(id);
  const category = evaluation?.indicator.category ?? kmIndicator(id).category;
  return `${nexusDomainHref(category, locale)}/${nexusIndicatorSlug(id)}`;
}

/** All Monitoring routes, used by the workspace frame for page titles. */
export const nexusMonitoringRoutes: readonly string[] = [
  monitoringHref(baseLocale),
  ...nexusMonitoredCategories.map((category) =>
    nexusDomainHref(category, baseLocale),
  ),
  ...nexusEvaluations.map((evaluation) =>
    nexusIndicatorHref(evaluation.indicator.id, baseLocale),
  ),
];
