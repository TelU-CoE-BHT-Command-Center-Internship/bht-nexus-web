"use client";

import type { NexusKmIndicatorCategory } from "@data/content/nexus-km-indicators";
import { useState } from "react";
import {
  type NexusSelectConfig,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import styles from "@/features/monitoring/monitoring.module.css";
import { kmCategoryLabel } from "@/features/monitoring/monitoring-core-text";
import type { NexusMonitoringDomain } from "@/features/monitoring/monitoring-domains";
import type { NexusMonitoringIndicatorProgress } from "@/features/monitoring/monitoring-indicator-progress";
import {
  MonitoringProgressChart,
  type MonitoringProgressPoint,
} from "@/features/monitoring/monitoring-progress-chart";
import { MonitoringCard } from "@/features/monitoring/monitoring-ui";
import { monitoringUiText } from "@/features/monitoring/monitoring-ui-text";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";

const DEFAULT_CATEGORY: NexusKmIndicatorCategory = "Riset";

function progressPoint(
  indicator: NexusMonitoringIndicatorProgress,
): MonitoringProgressPoint {
  return {
    id: indicator.id,
    label: indicator.label,
    progressPercent: indicator.progressPercent,
    realization: indicator.realization,
    status: indicator.status,
    target: indicator.target,
  };
}

export function NexusMonitoringCategoryProgress({
  domains,
  indicators,
}: {
  domains: readonly NexusMonitoringDomain[];
  indicators: readonly NexusMonitoringIndicatorProgress[];
}) {
  const locale = useLocale();
  const ui = monitoringUiText(locale);
  const [category, setCategory] =
    useState<NexusKmIndicatorCategory>(DEFAULT_CATEGORY);
  const [isCategoryOpen, setIsCategoryOpen] = useState(false);
  const domainOption = (domain: NexusMonitoringDomain) => ({
    label: fill(ui.categoryProgress.optionLabel, {
      count: domain.indicators,
      domain: domain.chartLabel,
    }),
    value: domain.id,
  });
  const categoryDomains = domains.filter((domain) => Boolean(domain.category));
  const [firstDomain, ...otherDomains] = categoryDomains;
  const selectConfig: NexusSelectConfig = {
    defaultValue: DEFAULT_CATEGORY,
    id: "monitoring-progress-category",
    label: ui.categoryProgress.selectLabel,
    options: firstDomain
      ? [domainOption(firstDomain), ...otherDomains.map(domainOption)]
      : [
          {
            label: fill(ui.categoryProgress.optionLabel, {
              count: 10,
              domain: kmCategoryLabel(DEFAULT_CATEGORY, locale),
            }),
            value: DEFAULT_CATEGORY,
          },
        ],
  };
  const activeDomain =
    categoryDomains.find((domain) => domain.category === category) ??
    categoryDomains[0];
  const visibleIndicators = indicators.filter(
    (indicator) => indicator.category === activeDomain?.category,
  );
  const categoryLabel =
    activeDomain?.label ?? kmCategoryLabel(category, locale);

  return (
    <div className={styles.categoryProgress}>
      <MonitoringCard
        actions={
          <div className={styles.categoryProgressSelect}>
            <NexusWorkspaceSelect
              config={selectConfig}
              isOpen={isCategoryOpen}
              name="monitoring-progress-category"
              onOpenChange={setIsCategoryOpen}
              onValueChange={(value) => {
                setCategory(value as NexusKmIndicatorCategory);
              }}
              placement="top-on-narrow"
              value={category}
            />
          </div>
        }
        description={fill(ui.categoryProgress.description, {
          category: categoryLabel,
        })}
        headingId="monitoring-category-progress-title"
        title={ui.categoryProgress.title}
      >
        <MonitoringProgressChart
          label={fill(ui.categoryProgress.chartAria, {
            category: categoryLabel,
            count: visibleIndicators.length,
          })}
          points={visibleIndicators.map(progressPoint)}
          scopeKey={category}
        />
      </MonitoringCard>
    </div>
  );
}
