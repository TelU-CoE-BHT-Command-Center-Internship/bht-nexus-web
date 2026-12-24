"use client";

import { MONITORING_GAP_LIMIT } from "@configs/limits";
import Link from "next/link";
import { useMemo, useState } from "react";
import { NexusWorkspaceEmptyState } from "@/components/workspace/workspace-elements";
import {
  NexusWorkspaceMobileCard,
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableBadge,
  NexusWorkspaceTablePrimary,
  nexusWorkspaceRecordStyles as recordStyles,
} from "@/components/workspace/workspace-records";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { MONITORING_STATUS } from "@/shared/content/monitoring-workbook";
import { formatMonitoringValue } from "@/shared/official-records/monitoring-evaluation";
import styles from "./monitoring.module.css";
import { MonitoringComposition } from "./monitoring-composition";
import {
  MonitoringProgressChart,
  type MonitoringProgressPoint,
} from "./monitoring-progress-chart";
import { NexusMonitoringRecentUpdates } from "./monitoring-recent-updates";
import {
  MonitoringCard,
  MonitoringChartSummary,
  MonitoringDistributionList,
  MonitoringMetricCard,
  MonitoringUnavailable,
} from "./monitoring-ui";
import { monitoringUiText } from "./monitoring-ui-text";
import type { NexusMonitoringUpdate } from "./monitoring-updates";
import type {
  MonitoringDomainView,
  MonitoringIndicatorSummary,
} from "./monitoring-view";

type StatusFilter = "all" | "not-computable" | "not-reached" | "reached";

function ArrowRightIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="M4 10h12M10.5 4.5 16 10l-5.5 5.5" />
    </svg>
  );
}

function matchesFilter(
  indicator: MonitoringIndicatorSummary,
  filter: StatusFilter,
) {
  if (filter === "all") return true;
  if (filter === "reached")
    return indicator.status === MONITORING_STATUS.reached;
  if (filter === "not-computable") {
    return (
      indicator.status === MONITORING_STATUS.notComputable ||
      indicator.status === MONITORING_STATUS.targetUnavailable
    );
  }
  return (
    indicator.status === MONITORING_STATUS.notReached ||
    indicator.status === MONITORING_STATUS.noRealization
  );
}

/**
 * Achievement of one indicator as a chart point. An indicator whose achievement cannot be computed
 * still gets its own row, so a missing number reads as not computed, not as zero achievement.
 */
function progressPoint(
  indicator: MonitoringIndicatorSummary,
): MonitoringProgressPoint {
  return {
    id: indicator.id,
    label: indicator.label,
    numberFormat: indicator.numberFormat,
    progressPercent: indicator.progressPercent,
    realization: indicator.realization,
    status:
      indicator.progressPercent === null
        ? "unavailable"
        : indicator.status === MONITORING_STATUS.reached
          ? "reached"
          : "not-reached",
    target: indicator.target,
  };
}

function percentLabel(share: number) {
  return `${Math.round(share * 100)}%`;
}

/**
 * Target as it is. The workbook uses one number for almost all indicators, but combined targets
 * like `9/1M` are shown whole and not split into comparison numbers.
 */
function targetLabel(
  indicator: MonitoringIndicatorSummary,
  fallback: string,
  locale: Locale,
) {
  if (indicator.target !== null) {
    return formatMonitoringValue(
      indicator.target,
      indicator.numberFormat,
      locale,
    );
  }
  return indicator.targetLiteral ?? fallback;
}

/**
 * Overview of one KM domain inside the Monitoring frame. The Summary page and
 * `/nexus/monitoring/<domain>` use this same component, so a domain has one truth.
 */
export function NexusMonitoringDomainOverview({
  periodLabel,
  updates,
  view,
}: {
  periodLabel: string;
  updates: readonly NexusMonitoringUpdate[];
  view: MonitoringDomainView;
}) {
  const locale = useLocale();
  const ui = monitoringUiText(locale);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const statusFilters: readonly { id: StatusFilter; label: string }[] = [
    { id: "all", label: ui.domainOverview.table.filters.all },
    { id: "reached", label: ui.domainOverview.table.filters.reached },
    { id: "not-reached", label: ui.domainOverview.table.filters.notReached },
    {
      id: "not-computable",
      label: ui.domainOverview.table.filters.uncomputable,
    },
  ];

  const filtered = useMemo(
    () =>
      view.indicators.filter((indicator) =>
        matchesFilter(indicator, statusFilter),
      ),
    [statusFilter, view.indicators],
  );
  const domainUpdates = useMemo(
    () => updates.filter((update) => update.domains.includes(view.category)),
    [updates, view.category],
  );

  const computableShare = view.total === 0 ? 0 : view.computable / view.total;
  const allLinkedCounted = view.counting.items.every(
    (item) => item.id === "counted" || item.value === 0,
  );
  const visibleGaps = view.gaps.slice(0, MONITORING_GAP_LIMIT);
  const hiddenGaps = view.gaps.length - visibleGaps.length;
  /* Data homes that really contributed records, not only those referenced. */
  const contributingHouses = view.sources.filter(
    (source) => source.records > 0,
  ).length;

  return (
    <>
      <div className={styles.summaryMetricGrid}>
        <MonitoringMetricCard
          detail={fill(ui.domainOverview.metrics.indicatorsDetail, {
            period: periodLabel,
            range: view.indicatorRange,
          })}
          icon="chart"
          label={fill(ui.domainOverview.metrics.indicatorsLabel, {
            domain: view.label,
          })}
          tone="blue"
          unit={ui.common.indicatorUnit}
          value={view.total}
          variant="summary"
        />
        <MonitoringMetricCard
          detail={fill(ui.domainOverview.metrics.computableDetail, {
            percent: percentLabel(computableShare),
          })}
          icon="database"
          label={ui.domainOverview.metrics.computableLabel}
          tone="green"
          unit={fill(ui.common.ofCount, { count: view.total })}
          value={view.computable}
          variant="summary"
        />
        <MonitoringMetricCard
          detail={fill(ui.domainOverview.metrics.reachedDetail, {
            percent: percentLabel(view.reachedShare),
          })}
          icon="target"
          label={ui.domainOverview.metrics.reachedLabel}
          tone="gold"
          unit={fill(ui.common.ofCount, { count: view.computable })}
          value={view.reached}
          variant="summary"
        />
        <MonitoringMetricCard
          detail={fill(ui.domainOverview.metrics.recordsDetail, {
            count: contributingHouses,
            period: periodLabel,
          })}
          icon="document"
          label={ui.domainOverview.metrics.recordsLabel}
          tone="violet"
          unit={ui.common.recordUnit}
          value={view.contributingRecords}
          variant="summary"
        />
      </div>

      <div className={styles.monitoringSection}>
        <MonitoringCard
          actions={
            <span className={styles.summaryChartUnit}>
              {ui.domainOverview.progress.unitHeader}
            </span>
          }
          description={fill(ui.domainOverview.progress.description, {
            domain: view.label,
            period: periodLabel,
          })}
          headingId="monitoring-domain-progress"
          title={ui.domainOverview.progress.title}
        >
          <MonitoringProgressChart
            label={fill(ui.domainOverview.progress.chartAria, {
              count: view.total,
              domain: view.label,
              period: periodLabel,
            })}
            points={view.indicators.map(progressPoint)}
            scopeKey={view.category}
          />
        </MonitoringCard>
      </div>

      <div className={styles.insightGrid}>
        <MonitoringCard
          description={fill(ui.domainOverview.sources.description, {
            domain: view.label,
            period: periodLabel,
          })}
          fill
          headingId="monitoring-domain-sources"
          title={ui.domainOverview.sources.title}
        >
          {view.sources.length === 0 ? (
            <MonitoringUnavailable
              description={fill(ui.domainOverview.sources.emptyDescription, {
                domain: view.label,
              })}
              title={ui.domainOverview.sources.emptyTitle}
            />
          ) : (
            <MonitoringComposition
              centerLabel={ui.common.recordUnit}
              chartLabel={fill(ui.domainOverview.sources.chartAria, {
                count: view.contributingRecords,
                domain: view.label,
              })}
              items={view.sources.map((source) => ({
                detail: fill(ui.common.indicatorCount, {
                  count: source.indicators,
                }),
                href: source.href,
                id: source.id,
                label: source.label,
                share: source.share,
                value: source.records,
              }))}
              unitLabel={ui.common.recordUnit}
            />
          )}
        </MonitoringCard>

        <MonitoringCard
          description={ui.domainOverview.gaps.description}
          fill
          headingId="monitoring-domain-gaps"
          title={ui.domainOverview.gaps.title}
        >
          {view.gaps.length === 0 ? (
            <MonitoringUnavailable
              description={
                view.computable === 0
                  ? fill(ui.domainOverview.gaps.uncomputableDescription, {
                      domain: view.label,
                    })
                  : fill(ui.domainOverview.gaps.noGapDescription, {
                      domain: view.label,
                    })
              }
              title={
                view.computable === 0
                  ? ui.domainOverview.gaps.uncomputableTitle
                  : ui.domainOverview.gaps.noGapTitle
              }
            />
          ) : (
            <>
              <MonitoringDistributionList
                items={visibleGaps.map((gap) => ({
                  detail: fill(ui.domainOverview.gaps.gapDetail, {
                    percent: gap.progressPercent ?? 0,
                    realization: formatMonitoringValue(
                      gap.realization,
                      gap.numberFormat,
                      locale,
                    ),
                    target: formatMonitoringValue(
                      gap.target,
                      gap.numberFormat,
                      locale,
                    ),
                  }),
                  href: gap.detailHref,
                  id: gap.id,
                  label: `${gap.id} · ${gap.label}`,
                  share: (gap.progressPercent ?? 0) / 100,
                  value: gap.gap,
                }))}
                valueLabel={(item) => {
                  const matchedGap = visibleGaps.find(
                    (gap) => gap.id === item.id,
                  );
                  return fill(ui.domainOverview.gaps.gapValue, {
                    count: formatMonitoringValue(
                      item.value,
                      matchedGap?.numberFormat ?? "count",
                      locale,
                    ),
                  });
                }}
              />
              {hiddenGaps > 0 ? (
                <MonitoringChartSummary>
                  {fill(ui.domainOverview.gaps.moreGapsSummary, {
                    count: hiddenGaps,
                    domain: view.label,
                  })}
                </MonitoringChartSummary>
              ) : null}
            </>
          )}
        </MonitoringCard>
      </div>

      <div className={styles.insightGrid}>
        <MonitoringCard
          description={view.recordForms?.description ?? ""}
          fill
          headingId="monitoring-domain-record-forms"
          title={ui.domainOverview.recordForms.title}
        >
          {view.recordForms ? (
            <MonitoringDistributionList
              items={view.recordForms.slices}
              valueLabel={(item) =>
                fill(ui.common.recordCount, { count: item.value })
              }
            />
          ) : (
            <MonitoringUnavailable
              description={fill(
                ui.domainOverview.recordForms.emptyDescription,
                { domain: view.label },
              )}
              title={ui.domainOverview.recordForms.emptyTitle}
            />
          )}
        </MonitoringCard>

        <MonitoringCard
          description={
            allLinkedCounted
              ? fill(ui.domainOverview.counting.allCountedDescription, {
                  domain: view.label,
                })
              : fill(ui.domainOverview.counting.partialCountedDescription, {
                  domain: view.label,
                })
          }
          fill
          headingId="monitoring-domain-counting"
          title={ui.domainOverview.counting.title}
        >
          {view.counting.linked === 0 ? (
            <MonitoringUnavailable
              description={view.counting.summary}
              title={ui.domainOverview.counting.emptyTitle}
            />
          ) : (
            <>
              <MonitoringDistributionList
                items={view.counting.items}
                valueLabel={(item) =>
                  fill(ui.common.recordCount, { count: item.value })
                }
              />
              <MonitoringChartSummary>
                {view.counting.summary}
              </MonitoringChartSummary>
            </>
          )}
        </MonitoringCard>
      </div>

      <div className={styles.monitoringSection}>
        <MonitoringCard
          actions={
            <fieldset className={styles.segment}>
              <legend className={styles.visuallyHidden}>
                {ui.domainOverview.table.filterLegend}
              </legend>
              {statusFilters.map((filter) => (
                <button
                  aria-pressed={filter.id === statusFilter}
                  data-active={filter.id === statusFilter}
                  key={filter.id}
                  onClick={() => setStatusFilter(filter.id)}
                  type="button"
                >
                  {filter.label}
                </button>
              ))}
            </fieldset>
          }
          description={fill(ui.domainOverview.table.description, {
            domain: view.label,
            shown: filtered.length,
            total: view.indicators.length,
          })}
          headingId="monitoring-domain-indicators"
          inlineHeader={false}
          title={fill(ui.domainOverview.table.title, { domain: view.label })}
        >
          <div className={styles.tableSurface}>
            <NexusWorkspaceRecordTable
              locale={locale}
              caption={fill(ui.domainOverview.table.caption, {
                domain: view.label,
              })}
              columns={[
                {
                  id: "indicator",
                  label: ui.domainOverview.table.columns.indicator,
                  primary: true,
                },
                { id: "house", label: ui.domainOverview.table.columns.house },
                { id: "target", label: ui.domainOverview.table.columns.target },
                {
                  id: "realization",
                  label: ui.domainOverview.table.columns.realization,
                },
                {
                  id: "progress",
                  label: ui.domainOverview.table.columns.progress,
                },
                { id: "status", label: ui.domainOverview.table.columns.status },
                { id: "action", label: ui.domainOverview.table.columns.action },
              ]}
              empty={
                <NexusWorkspaceEmptyState
                  locale={locale}
                  description={fill(ui.domainOverview.table.emptyDescription, {
                    domain: view.label,
                  })}
                  onResetFilters={() => setStatusFilter("all")}
                  title={ui.domainOverview.table.emptyTitle}
                />
              }
              pagination={null}
              rows={filtered.map((indicator) => ({
                cells: {
                  action: (
                    <Link
                      className={styles.inlineLink}
                      href={indicator.detailHref}
                      prefetch={false}
                    >
                      {fill(ui.domainOverview.table.openLink, {
                        id: indicator.id,
                      })}
                      <ArrowRightIcon />
                    </Link>
                  ),
                  house: indicator.houseLabel,
                  indicator: (
                    <NexusWorkspaceTablePrimary
                      subtitle={indicator.label}
                      title={indicator.id}
                    />
                  ),
                  progress:
                    indicator.progressPercent === null
                      ? ui.common.notComputable
                      : `${indicator.progressPercent}%`,
                  realization:
                    indicator.realization === null
                      ? ui.common.notComputable
                      : formatMonitoringValue(
                          indicator.realization,
                          indicator.numberFormat,
                          locale,
                        ),
                  status: (
                    <NexusWorkspaceTableBadge tone={indicator.statusTone}>
                      {indicator.statusLabel}
                    </NexusWorkspaceTableBadge>
                  ),
                  target: targetLabel(
                    indicator,
                    ui.common.notAvailable,
                    locale,
                  ),
                },
                id: indicator.id,
                mobile: (
                  <NexusWorkspaceMobileCard
                    action={
                      <Link
                        className={recordStyles.mobileAction}
                        href={indicator.detailHref}
                        prefetch={false}
                      >
                        {fill(ui.domainOverview.table.mobileOpenLink, {
                          id: indicator.id,
                        })}
                        <ArrowRightIcon />
                      </Link>
                    }
                    eyebrow={
                      <NexusWorkspaceTableBadge tone={indicator.statusTone}>
                        {indicator.statusLabel}
                      </NexusWorkspaceTableBadge>
                    }
                    meta={
                      <dl>
                        <div>
                          <dt>{ui.domainOverview.table.columns.target}</dt>
                          <dd>
                            {targetLabel(
                              indicator,
                              ui.common.notAvailable,
                              locale,
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt>{ui.domainOverview.table.columns.realization}</dt>
                          <dd>
                            {indicator.realization === null
                              ? ui.common.notComputable
                              : formatMonitoringValue(
                                  indicator.realization,
                                  indicator.numberFormat,
                                  locale,
                                )}
                          </dd>
                        </div>
                        <div>
                          <dt>{ui.domainOverview.table.columns.progress}</dt>
                          <dd>
                            {indicator.progressPercent === null
                              ? ui.common.notComputable
                              : `${indicator.progressPercent}%`}
                          </dd>
                        </div>
                        <div>
                          <dt>{ui.domainOverview.table.columns.house}</dt>
                          <dd>{indicator.houseLabel}</dd>
                        </div>
                      </dl>
                    }
                    title={`${indicator.id} · ${indicator.label}`}
                  />
                ),
              }))}
            />
          </div>
          {view.notes.length > 0 ? (
            <ul className={styles.computabilityNotes}>
              {view.notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          ) : null}
        </MonitoringCard>
      </div>

      <NexusMonitoringRecentUpdates
        description={fill(ui.domainOverview.recentUpdates.description, {
          domain: view.label,
        })}
        emptyDescription={fill(
          ui.domainOverview.recentUpdates.emptyDescription,
          { domain: view.label },
        )}
        headingId="monitoring-domain-recent-updates"
        title={fill(ui.domainOverview.recentUpdates.title, {
          domain: view.label,
        })}
        updates={domainUpdates}
      />
    </>
  );
}
