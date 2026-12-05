import type { Locale } from "@/i18n/locales";
import type { NexusKmIndicatorCategory } from "@/shared/content/nexus-km-indicators";
import { nexusMonitoredCategories } from "@/shared/official-records/monitoring-evaluation";
import { getNexusMonitoringCategories } from "./monitoring-categories";
import { nexusMonitoringIndicatorProgress } from "./monitoring-indicator-progress";
import {
  type NexusMonitoringInput,
  summarizeCategory,
} from "./monitoring-measurement";
import { resolveRecordPeriod } from "./monitoring-sources";
import { nexusMonitoringUpdates } from "./monitoring-updates";
import { buildDomainView, type MonitoringDomainView } from "./monitoring-view";

/**
 * One data preparation for the KM Monitoring frame. The Summary and every domain overview use the
 * same function so cards, charts, tables and updates read from one calculation.
 */
export function getNexusMonitoringLandingData(
  input: NexusMonitoringInput,
  locale: Locale,
) {
  const records = input.records.filter(
    (record) =>
      resolveRecordPeriod(record, input.period, locale).state === "in-period",
  );
  const periodInput = { ...input, records };
  const domainViews = Object.fromEntries(
    nexusMonitoredCategories.map((category) => [
      category,
      buildDomainView(category, periodInput, locale),
    ]),
  ) as Record<NexusKmIndicatorCategory, MonitoringDomainView | undefined>;

  const domainStatuses = nexusMonitoredCategories.map((category) => {
    const summary = summarizeCategory(category, periodInput, locale);
    return {
      category,
      notComputable: summary.notComputable,
      notReached: summary.notReached,
      reached: summary.reached,
    };
  });

  const totals = domainStatuses.reduce(
    (sum, domain) => ({
      notComputable: sum.notComputable + domain.notComputable,
      notReached: sum.notReached + domain.notReached,
      reached: sum.reached + domain.reached,
    }),
    { notComputable: 0, notReached: 0, reached: 0 },
  );

  return {
    categories: getNexusMonitoringCategories(records, locale),
    domainViews,
    indicatorProgress: nexusMonitoringIndicatorProgress(periodInput, locale),
    targetSummary: {
      domains: domainStatuses.map(({ category, notReached, reached }) => ({
        category,
        notReached,
        reached,
      })),
      notComputable: totals.notComputable,
      notReached: totals.notReached,
      period: input.period,
      reached: totals.reached,
    },
    updates: nexusMonitoringUpdates(records),
  };
}

export type NexusMonitoringLandingData = ReturnType<
  typeof getNexusMonitoringLandingData
>;
