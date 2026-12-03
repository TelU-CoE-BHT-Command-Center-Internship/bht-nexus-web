import type { NexusKmIndicatorCategory } from "@data/content/nexus-km-indicators";
import { getNexusMonitoringCategories } from "@/components/nexus-monitoring/nexus-monitoring-categories";
import { nexusMonitoredCategories } from "@/components/nexus-monitoring/nexus-monitoring-evaluation";
import { nexusMonitoringIndicatorProgress } from "@/components/nexus-monitoring/nexus-monitoring-indicator-progress";
import {
  type NexusMonitoringInput,
  summarizeCategory,
} from "@/components/nexus-monitoring/nexus-monitoring-measurement";
import { resolveRecordPeriod } from "@/components/nexus-monitoring/nexus-monitoring-sources";
import { nexusMonitoringUpdates } from "@/components/nexus-monitoring/nexus-monitoring-updates";
import {
  buildDomainView,
  type MonitoringDomainView,
} from "@/components/nexus-monitoring/nexus-monitoring-view";

/**
 * One data preparation for the KM Monitoring frame. The Summary and every domain overview use the
 * same function so cards, charts, tables and updates read from one calculation.
 */
export function getNexusMonitoringLandingData(input: NexusMonitoringInput) {
  const records = input.records.filter(
    (record) => resolveRecordPeriod(record, input.period).state === "in-period",
  );
  const periodInput = { ...input, records };
  const domainViews = Object.fromEntries(
    nexusMonitoredCategories.map((category) => [
      category,
      buildDomainView(category, periodInput),
    ]),
  ) as Record<NexusKmIndicatorCategory, MonitoringDomainView | undefined>;

  const domainStatuses = nexusMonitoredCategories.map((category) => {
    const summary = summarizeCategory(category, periodInput);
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
    categories: getNexusMonitoringCategories(records),
    domainViews,
    indicatorProgress: nexusMonitoringIndicatorProgress(periodInput),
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
