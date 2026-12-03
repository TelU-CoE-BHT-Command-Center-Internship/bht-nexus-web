import { NEXUS_EVALUATION_PERIOD } from "@/components/nexus-monitoring/nexus-monitoring-evaluation";
import type { NexusMonitoringPeriodRecord } from "@/components/nexus-monitoring/nexus-monitoring-targets";

/**
 * Evaluation period choice in KM Monitoring. One period is one evaluation year with one target per
 * indicator. The workbook's `TW 1` to `TW 4` columns hold quarterly achievement notes, not targets,
 * so status is only judged per year; the quarter dimension is read in the indicator detail. Periods
 * are the workbook's initial period plus those managers added.
 */
export type NexusMonitoringScope = "year";

export type NexusMonitoringPeriod = {
  id: string;
  /** Short label for the picker button, in the style "Tahun 2026". */
  label: string;
  /** Range of months this period represents. */
  rangeLabel: string;
  scope: NexusMonitoringScope;
  year: string;
};

export const NEXUS_DEFAULT_MONITORING_PERIOD_ID: string =
  NEXUS_EVALUATION_PERIOD;

/** Name of the address parameter that carries the period between Monitoring pages. */
export const NEXUS_MONITORING_PERIOD_PARAM = "periode";

export function nexusMonitoringPeriodFromRecord(
  record: Pick<NexusMonitoringPeriodRecord, "id" | "year">,
): NexusMonitoringPeriod {
  return {
    id: record.id,
    label: `Tahun ${record.year}`,
    rangeLabel: "Januari–Desember",
    scope: "year",
    year: String(record.year),
  };
}

/** Registered periods, newest first. */
export function nexusMonitoringPeriodOptions(
  records: readonly NexusMonitoringPeriodRecord[],
): readonly NexusMonitoringPeriod[] {
  return [...records]
    .sort((first, second) => second.year - first.year)
    .map(nexusMonitoringPeriodFromRecord);
}

/**
 * Reads the period parameter from the address. An empty value means the default period; an
 * unregistered value is passed on so the page can say the period is not registered instead of
 * silently opening another one.
 */
export function nexusMonitoringPeriodParam(
  value: string | string[] | undefined,
): string | undefined {
  const raw = Array.isArray(value) ? value[0] : value;
  const trimmed = raw?.trim();
  return trimmed ? trimmed : undefined;
}

/** Adds the period to a Monitoring link when it is not the default period. */
export function nexusMonitoringPeriodHref(href: string, periodId: string) {
  if (periodId === NEXUS_DEFAULT_MONITORING_PERIOD_ID) return href;
  return `${href}?${NEXUS_MONITORING_PERIOD_PARAM}=${encodeURIComponent(periodId)}`;
}
