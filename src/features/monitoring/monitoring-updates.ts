import {
  MONITORING_MONTH_ABBREVIATIONS,
  MONITORING_MONTH_NAMES,
} from "@data/content/monitoring-workbook";
import {
  type NexusKmIndicatorCategory,
  nexusKmIndicators,
} from "@data/content/nexus-km-indicators";
import type { NexusMonitoringRecord } from "@/features/monitoring/monitoring-sources";

export type NexusMonitoringUpdate = {
  domains: readonly NexusKmIndicatorCategory[];
  id: string;
  indicatorIds: readonly string[];
  sourceId: string;
  sourceLabel: string;
  title: string;
  updatedAt: string;
};

const indicatorById = new Map(
  nexusKmIndicators.map((indicator) => [indicator.id, indicator]),
);

const monthNumbers: Record<string, number> = {
  ...MONITORING_MONTH_NAMES,
  ...MONITORING_MONTH_ABBREVIATIONS,
};

const UPDATE_PREFIX = /^(?:Diperbarui|Updated)\s+/i;

function updateTimestamp(label: string) {
  const normalized = label.replace(UPDATE_PREFIX, "").trim();
  const match =
    /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})(?:\s*[·,]\s*(\d{1,2})[.:](\d{2}))?/.exec(
      normalized,
    );
  if (!match) return Date.parse(normalized) || 0;

  const month = monthNumbers[match[2]?.toLowerCase() ?? ""];
  if (month === undefined) return 0;
  return Date.UTC(
    Number(match[3]),
    month - 1,
    Number(match[1]),
    Number(match[4] ?? 0),
    Number(match[5] ?? 0),
  );
}

function updateLabel(label: string) {
  return label.replace(UPDATE_PREFIX, "").trim();
}

/**
 * Updates that can really affect Monitoring: only Official Data with an explicit KM indicator link.
 * No actor or audit status is guessed at this layer.
 */
export function nexusMonitoringUpdates(
  records: readonly NexusMonitoringRecord[],
): readonly NexusMonitoringUpdate[] {
  return records
    .filter((record) => record.kmIds.length > 0)
    .map((record) => {
      const indicators = record.kmIds
        .map((id) => indicatorById.get(id))
        .filter((indicator): indicator is NonNullable<typeof indicator> =>
          Boolean(indicator),
        );

      return {
        domains: [
          ...new Set(indicators.map((indicator) => indicator.category)),
        ],
        id: record.publicId,
        indicatorIds: [...new Set(indicators.map((indicator) => indicator.id))],
        sourceId: record.house.family,
        sourceLabel: record.house.label,
        title: record.title,
        updatedAt: updateLabel(record.updatedAt),
        updatedAtSort: updateTimestamp(record.updatedAt),
      };
    })
    .sort(
      (first, second) =>
        second.updatedAtSort - first.updatedAtSort ||
        second.id.localeCompare(first.id, undefined, { numeric: true }),
    )
    .map(({ updatedAtSort: _updatedAtSort, ...update }) => update);
}
