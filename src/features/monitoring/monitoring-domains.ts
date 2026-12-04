import {
  MONITORING_ALL_DOMAINS,
  MONITORING_DOMAIN_META,
} from "@data/content/monitoring-workbook";
import type { NexusKmIndicatorCategory } from "@data/content/nexus-km-indicators";
import type { NexusWorkspaceIconName } from "@/components/workspace/workspace-icons";
import type { NexusMonitoringCategory } from "@/features/monitoring/monitoring-categories";
import {
  kmCategoryChartLabel,
  kmCategoryLabel,
  monitoringCoreText,
} from "@/features/monitoring/monitoring-core-text";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";

/** Marker of the combined domain; not a KM category and never counted twice. */
export const NEXUS_ALL_DOMAINS = MONITORING_ALL_DOMAINS;

export type NexusMonitoringDomainId =
  | typeof NEXUS_ALL_DOMAINS
  | NexusKmIndicatorCategory;

/**
 * Visual identity of each domain in the Summary picker. Icon and colour only help recognition;
 * state and achievement are always stated in text.
 */
export type NexusMonitoringDomainIdentity = {
  accent: string;
  chartLabel: string;
  icon: NexusWorkspaceIconName;
};

export function nexusMonitoringDomainIdentity(
  id: NexusMonitoringDomainId,
  locale: Locale,
): NexusMonitoringDomainIdentity {
  const meta = MONITORING_DOMAIN_META[id];
  return {
    accent: meta.accent,
    chartLabel:
      id === NEXUS_ALL_DOMAINS
        ? monitoringCoreText(locale).allDomainsChartLabel
        : kmCategoryChartLabel(id, locale),
    icon: meta.icon,
  };
}

export type NexusMonitoringDomain = {
  accent: string;
  /** KM category represented; empty for the combined domain. */
  category?: NexusKmIndicatorCategory;
  /** Short name for the chart axis; tabs use the full domain name. */
  chartLabel: string;
  icon: NexusWorkspaceIconName;
  id: NexusMonitoringDomainId;
  indicators: number;
  label: string;
  meta: string;
  records: number;
};

/**
 * Domains for the Summary picker: one combined domain followed by all canonical KM categories.
 * Indicator and record counts come from the KM registry and the Official Data homes.
 */
export function nexusMonitoringDomains(
  categories: readonly NexusMonitoringCategory[],
  locale: Locale,
): readonly NexusMonitoringDomain[] {
  const text = monitoringCoreText(locale);
  const indicators = categories.reduce(
    (total, category) => total + category.indicators,
    0,
  );
  const records = categories.reduce(
    (total, category) => total + category.records,
    0,
  );

  return [
    {
      ...nexusMonitoringDomainIdentity(NEXUS_ALL_DOMAINS, locale),
      id: NEXUS_ALL_DOMAINS,
      indicators,
      label: text.allDomainsLabel,
      meta: fill(text.domainMeta, { count: indicators }),
      records,
    },
    ...categories.map((category) => ({
      ...nexusMonitoringDomainIdentity(category.category, locale),
      category: category.category,
      id: category.category,
      indicators: category.indicators,
      label: kmCategoryLabel(category.category, locale),
      meta: fill(text.domainMeta, { count: category.indicators }),
      records: category.records,
    })),
  ];
}
