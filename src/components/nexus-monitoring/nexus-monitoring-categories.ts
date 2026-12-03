import {
  type NexusKmIndicatorCategory,
  nexusKmIndicators,
} from "@data/content/nexus-km-indicators";
import {
  nexusCategoryIsMonitored,
  nexusDomainHref,
} from "@/components/nexus-monitoring/nexus-monitoring-evaluation";
import type { NexusMonitoringRecord } from "@/components/nexus-monitoring/nexus-monitoring-sources";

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

const stateLabels: Record<NexusCategoryMonitoringState, string> = {
  monitored: "Pemantauan tersedia",
  "sources-connected": "Sumber realisasi terhubung",
  "sources-none": "Sumber realisasi belum terhubung",
  "sources-partial": "Sumber realisasi sebagian terhubung",
};

function categoryDetail(
  state: NexusCategoryMonitoringState,
  connected: number,
  indicators: number,
) {
  if (state === "monitored") {
    return `Capaian ${indicators} indikator dihitung dari data resmi pembentuknya.`;
  }
  if (state === "sources-none") {
    return "Belum ada rekam resmi yang dikaitkan dengan indikator kategori ini, sehingga capaiannya belum dapat dihitung.";
  }
  return `${connected} dari ${indicators} indikator sudah memiliki rekam resmi berkait. Target dan capaiannya disiapkan menyusul.`;
}

/**
 * Category summary for the KM Monitoring page. The category list and indicator counts derive from
 * the canonical KM registry, while source connection is counted from the same official data homes
 * as the Official Data page.
 */
export function getNexusMonitoringCategories(
  records: readonly NexusMonitoringRecord[],
): readonly NexusMonitoringCategory[] {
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
        detail: categoryDetail(state, connectedIndicators, bucket.indicators),
        href: state === "monitored" ? nexusDomainHref(category) : undefined,
        indicators: bucket.indicators,
        order: bucket.order,
        records: bucket.records.size,
        state,
        stateLabel: stateLabels[state],
      };
    })
    .sort((first, second) => first.order - second.order);
}
