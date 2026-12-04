import {
  type NexusKmIndicatorCategory,
  nexusKmIndicators,
} from "@data/content/nexus-km-indicators";
import { monitoringCoreText } from "@/features/monitoring/monitoring-core-text";
import {
  nexusCategoryIsMonitored,
  nexusDomainHref,
} from "@/features/monitoring/monitoring-evaluation";
import type { NexusMonitoringRecord } from "@/features/monitoring/monitoring-sources";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";

/**
 * Monitoring state of a KM category. A category not monitored yet is never shown as 0% achievement:
 * unknown differs from zero.
 */
export type NexusCategoryMonitoringState =
  | "monitored"
  | "sources-connected"
  | "sources-none"
  | "sources-partial";

export type NexusMonitoringCategory = {
  category: NexusKmIndicatorCategory;
  /** Indicators with an official record linked in the current period. */
  connectedIndicators: number;
  detail: string;
  href?: string;
  indicators: number;
  /** Smallest indicator number in the category; keeps the workbook order. */
  order: number;
  /** Distinct official records linked to indicators of this category. */
  records: number;
  state: NexusCategoryMonitoringState;
  stateLabel: string;
};

function categoryDetail(
  state: NexusCategoryMonitoringState,
  connected: number,
  indicators: number,
  locale: Locale,
) {
  const { categoryDetails } = monitoringCoreText(locale);
  if (state === "monitored") {
    return fill(categoryDetails.monitored, { indicators });
  }
  if (state === "sources-none") {
    return categoryDetails["sources-none"];
  }
  return fill(categoryDetails["sources-partial-or-connected"], {
    connected,
    indicators,
  });
}

/**
 * Category summary for the KM Monitoring page. The category list and indicator counts derive from
 * the canonical KM registry, while source connection is counted from the same official data homes
 * as the Official Data page.
 */
export function getNexusMonitoringCategories(
  records: readonly NexusMonitoringRecord[],
  locale: Locale,
): readonly NexusMonitoringCategory[] {
  const { categoryStates } = monitoringCoreText(locale);
  const categories = new Map<
    NexusKmIndicatorCategory,
    {
      connected: Set<string>;
      indicators: number;
      order: number;
      records: Set<string>;
    }
  >();

  for (const indicator of nexusKmIndicators) {
    const bucket = categories.get(indicator.category) ?? {
      connected: new Set<string>(),
      indicators: 0,
      order: indicator.number,
      records: new Set<string>(),
    };
    bucket.indicators += 1;
    // Category order follows the workbook: smallest indicator number first.
    bucket.order = Math.min(bucket.order, indicator.number);
    categories.set(indicator.category, bucket);
  }

  for (const record of records) {
    for (const kmId of record.kmIds) {
      const indicator = nexusKmIndicators.find((item) => item.id === kmId);
      if (!indicator) continue;
      const bucket = categories.get(indicator.category);
      if (!bucket) continue;
      bucket.connected.add(kmId);
      bucket.records.add(record.publicId);
    }
  }

  return [...categories.entries()]
    .map(([category, bucket]) => {
      const connectedIndicators = bucket.connected.size;
      const state: NexusCategoryMonitoringState = nexusCategoryIsMonitored(
        category,
      )
        ? "monitored"
        : connectedIndicators === 0
          ? "sources-none"
          : connectedIndicators === bucket.indicators
            ? "sources-connected"
            : "sources-partial";

      return {
        category,
        connectedIndicators,
        detail: categoryDetail(
          state,
          connectedIndicators,
          bucket.indicators,
          locale,
        ),
        href:
          state === "monitored" ? nexusDomainHref(category, locale) : undefined,
        indicators: bucket.indicators,
        order: bucket.order,
        records: bucket.records.size,
        state,
        stateLabel: categoryStates[state],
      };
    })
    .sort((first, second) => first.order - second.order);
}
