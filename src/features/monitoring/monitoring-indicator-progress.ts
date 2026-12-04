import { MONITORING_STATUS } from "@data/content/monitoring-workbook";
import {
  type NexusKmIndicatorCategory,
  type NexusKmIndicatorId,
  nexusKmIndicators,
} from "@data/content/nexus-km-indicators";
import { kmIndicatorLabel } from "@/features/monitoring/monitoring-core-text";
import {
  measureMonitoredIndicators,
  type NexusMonitoringInput,
} from "@/features/monitoring/monitoring-measurement";
import type { Locale } from "@/i18n/locales";

export type NexusMonitoringIndicatorProgressStatus =
  | "not-reached"
  | "reached"
  | "unavailable";

export type NexusMonitoringIndicatorProgress = {
  category: NexusKmIndicatorCategory;
  id: NexusKmIndicatorId;
  label: string;
  progressPercent: number | null;
  realization: number | null;
  status: NexusMonitoringIndicatorProgressStatus;
  target: number | null;
};

/**
 * One canonical indicator list for the category chart. Indicators with evaluation metadata fill
 * their achievement; the others stay as not computed, not as zero achievement.
 */
export function nexusMonitoringIndicatorProgress(
  input: NexusMonitoringInput,
  locale: Locale,
): readonly NexusMonitoringIndicatorProgress[] {
  const measurements = new Map(
    measureMonitoredIndicators(input, locale).map((measurement) => [
      measurement.evaluation.indicator.id,
      measurement,
    ]),
  );

  return nexusKmIndicators.map((indicator) => {
    const measurement = measurements.get(indicator.id);
    const label = kmIndicatorLabel(indicator.id, locale);
    if (!measurement || measurement.progress === null) {
      return {
        category: indicator.category,
        id: indicator.id,
        label,
        progressPercent: null,
        realization: measurement?.realization ?? null,
        status: "unavailable",
        target: measurement?.target.value ?? null,
      };
    }

    return {
      category: indicator.category,
      id: indicator.id,
      label,
      progressPercent: Math.round(measurement.progress * 100),
      realization: measurement.realization,
      status:
        measurement.status === MONITORING_STATUS.reached
          ? "reached"
          : "not-reached",
      target: measurement.target.value,
    };
  });
}
