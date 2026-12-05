import monitoringCoreTexts from "@data/content/monitoring-core.json";
import monitoringEvaluationTexts from "@data/content/monitoring-evaluations.json";
import kmIndicatorLabels from "@data/content/nexus-km-indicator-labels.json";
import type { Locale } from "@/i18n/locales";
import type {
  NexusKmIndicatorCategory,
  NexusKmIndicatorId,
} from "@/shared/content/nexus-km-indicators";

const coreTexts: Record<Locale, (typeof monitoringCoreTexts)["id"]> =
  monitoringCoreTexts;
const evaluationTexts: Record<
  Locale,
  (typeof monitoringEvaluationTexts)["id"]
> = monitoringEvaluationTexts;
const indicatorLabelTexts: Record<Locale, (typeof kmIndicatorLabels)["id"]> =
  kmIndicatorLabels;

/** Core domain, measurement, record and view words of Monitoring, from data/content/monitoring-core.json. */
export const monitoringCoreText = (locale: Locale) => coreTexts[locale];
export type MonitoringCoreText = ReturnType<typeof monitoringCoreText>;

/** Evaluation definitions, calculations and workbook notes, from data/content/monitoring-evaluations.json. */
export const monitoringEvaluationsText = (locale: Locale) =>
  evaluationTexts[locale];
export type MonitoringEvaluationsText = ReturnType<
  typeof monitoringEvaluationsText
>;

/** Localized KM indicator label for KM-1..KM-46. */
export function kmIndicatorLabel(
  id: NexusKmIndicatorId,
  locale: Locale,
): string {
  return indicatorLabelTexts[locale][id];
}

/** Localized KM category name. */
export function kmCategoryLabel(
  category: NexusKmIndicatorCategory,
  locale: Locale,
): string {
  return coreTexts[locale].categories[category];
}

/** Short localized KM category name for chart axes. */
export function kmCategoryChartLabel(
  category: NexusKmIndicatorCategory,
  locale: Locale,
): string {
  return coreTexts[locale].categoryChartLabels[category];
}
