"use client";

import type { NexusKmIndicatorCategory } from "@data/content/nexus-km-indicators";
import styles from "@/features/monitoring/monitoring.module.css";
import {
  MonitoringDomainTargetChart,
  type MonitoringDomainTargetPoint,
  MonitoringRadialChart,
} from "@/features/monitoring/monitoring-charts";
import type { NexusMonitoringDomain } from "@/features/monitoring/monitoring-domains";
import { MonitoringNumber } from "@/features/monitoring/monitoring-number";
import {
  MonitoringBadge,
  MonitoringCard,
  MonitoringChartFrame,
} from "@/features/monitoring/monitoring-ui";
import { monitoringUiText } from "@/features/monitoring/monitoring-ui-text";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";

/**
 * Target status of one domain in the current period. A domain without evaluation metadata is not
 * sent here; the chart marks it as not computed, not as zero achievement.
 */
export type NexusMonitoringDomainStatus = {
  category: NexusKmIndicatorCategory;
  notReached: number;
  reached: number;
};

export type NexusMonitoringTargetSummary = {
  domains: readonly NexusMonitoringDomainStatus[];
  notComputable: number;
  notReached: number;
  period: string;
  reached: number;
};

function targetPoints(
  domains: readonly NexusMonitoringDomain[],
  targetSummary: NexusMonitoringTargetSummary,
): readonly MonitoringDomainTargetPoint[] {
  const statusByCategory = new Map(
    targetSummary.domains.map((domain) => [domain.category, domain]),
  );

  return domains.flatMap((domain) => {
    if (!domain.category) return [];
    const status = statusByCategory.get(domain.category);
    const computed = status ? status.reached + status.notReached : 0;

    return [
      {
        id: domain.id,
        label: domain.chartLabel,
        notReached: status?.notReached ?? 0,
        reached: status?.reached ?? 0,
        unavailable: domain.indicators - computed,
      },
    ];
  });
}

export function NexusMonitoringSummaryAnalytics({
  domains,
  targetSummary,
}: {
  domains: readonly NexusMonitoringDomain[];
  targetSummary: NexusMonitoringTargetSummary;
}) {
  const ui = monitoringUiText(useLocale());
  const points = targetPoints(domains, targetSummary);
  const totalIndicators = domains.reduce(
    (sum, domain) => sum + (domain.category ? domain.indicators : 0),
    0,
  );
  const computed = targetSummary.reached + targetSummary.notReached;
  const unavailable = totalIndicators - computed;
  const reachedShare = computed === 0 ? 0 : targetSummary.reached / computed;

  return (
    <div className={styles.summaryAnalyticsGrid}>
      <MonitoringCard
        actions={
          <span className={styles.summaryChartUnit}>
            {ui.summaryAnalytics.chartUnit}
          </span>
        }
        description={fill(ui.summaryAnalytics.domainChartDescription, {
          period: targetSummary.period,
        })}
        headingId="monitoring-summary-domain-targets"
        title={ui.summaryAnalytics.domainChartTitle}
      >
        <MonitoringChartFrame
          fluid
          label={fill(ui.summaryAnalytics.domainChartAria, {
            notReached: targetSummary.notReached,
            period: targetSummary.period,
            reached: targetSummary.reached,
            unavailable,
          })}
        >
          <MonitoringDomainTargetChart height={270} points={points} />
        </MonitoringChartFrame>
      </MonitoringCard>

      <section
        aria-labelledby="monitoring-summary-target-gauge"
        className={`${styles.targetCard} ${styles.summaryTargetCard}`}
      >
        <div className={styles.targetPanel}>
          <div className={styles.cardHeading}>
            <h3 id="monitoring-summary-target-gauge">
              {ui.summaryAnalytics.gaugeTitle}
            </h3>
            <p>{ui.summaryAnalytics.gaugeDescription}</p>
          </div>
          <div className={styles.targetChartWrap}>
            <div className={styles.targetChart}>
              <MonitoringRadialChart
                centerLabel={ui.summaryAnalytics.gaugeCenterLabel}
                height={310}
                nameOffsetY={-34}
                share={reachedShare}
                valueLabel={`${targetSummary.reached} / ${computed}`}
                valueOffsetY={-64}
              />
            </div>
            <span className={styles.targetPill}>
              <MonitoringBadge>
                {fill(ui.summaryAnalytics.gaugePill, {
                  computed,
                  total: totalIndicators,
                })}
              </MonitoringBadge>
            </span>
          </div>
        </div>
        <div className={styles.targetFooter}>
          <div>
            <p>{ui.summaryAnalytics.footerReached}</p>
            <strong>
              <MonitoringNumber value={targetSummary.reached} />
            </strong>
          </div>
          <span aria-hidden="true" className={styles.targetDivider} />
          <div>
            <p>{ui.summaryAnalytics.footerNotReached}</p>
            <strong>
              <MonitoringNumber value={targetSummary.notReached} />
            </strong>
          </div>
          <span aria-hidden="true" className={styles.targetDivider} />
          <div>
            <p>{ui.summaryAnalytics.footerUnavailable}</p>
            <strong>
              <MonitoringNumber value={unavailable} />
            </strong>
          </div>
        </div>
      </section>
    </div>
  );
}
