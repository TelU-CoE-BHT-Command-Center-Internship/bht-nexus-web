"use client";

import {
  MONITORING_INDICATOR_DEFAULT_PAGE_SIZE,
  MONITORING_INDICATOR_PAGE_SIZES,
} from "@configs/limits";
import Link from "next/link";
import { useMemo, useState } from "react";
import { NexusTablePagination } from "@/components/workspace/table-pagination";
import { NexusWorkspaceBreadcrumb } from "@/components/workspace/workspace-breadcrumb";
import {
  NexusWorkspaceEmptyState,
  NexusWorkspaceLinkButton,
} from "@/components/workspace/workspace-elements";
import { displayRecordId } from "@/components/workspace/workspace-format";
import {
  NexusWorkspaceMobileCard,
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableAction,
  NexusWorkspaceTableBadge,
  NexusWorkspaceTablePrimary,
} from "@/components/workspace/workspace-records";
import type { NexusSelectConfig } from "@/components/workspace/workspace-select";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import {
  formatMonitoringValue,
  monitoringHref,
} from "@/shared/official-records/monitoring-evaluation";
import type { NexusEvaluationQuarter } from "@/shared/official-records/monitoring-quarter";
import type {
  OfficialRecordCorrectionChange,
  OfficialRecordCorrectionValues,
} from "@/shared/official-records/official-record-corrections";
import { officialRecordsText } from "@/shared/official-records/official-records-text";
import styles from "./monitoring.module.css";
import { MonitoringQuarterChart } from "./monitoring-charts";
import { MonitoringComposition } from "./monitoring-composition";
import { nexusMonitoringPeriodHref } from "./monitoring-period";
import { MonitoringRecordDetail } from "./monitoring-record-detail";
import {
  MonitoringBadge,
  MonitoringCard,
  MonitoringChartFrame,
  MonitoringChartSummary,
  MonitoringDistributionList,
  MonitoringMetricCard,
  MonitoringUnavailable,
} from "./monitoring-ui";
import { type MonitoringUiText, monitoringUiText } from "./monitoring-ui-text";
import type {
  MonitoringIndicatorView,
  MonitoringRecordView,
} from "./monitoring-view";

/** Filter marker meaning all quarters, not one of them. */
const ALL_QUARTERS = "all";

type QuarterFilter = NexusEvaluationQuarter | typeof ALL_QUARTERS;

function ArrowRightIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="M4 10h12M10.5 4.5 16 10l-5.5 5.5" />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="M16 10H4M9.5 4.5 4 10l5.5 5.5" />
    </svg>
  );
}

function lowerFirst(value: string, locale: Locale) {
  return (
    value.charAt(0).toLocaleLowerCase(INTL_LOCALE[locale]) + value.slice(1)
  );
}

/**
 * Achievement sentence fully determined by numbers. No pace judgement such as "on track" because
 * the KM 2026 workbook sets no such rule.
 */
function progressSentence(
  view: MonitoringIndicatorView,
  ui: MonitoringUiText,
  locale: Locale,
) {
  const { difference, numberFormat, progressPercent, realization, target } =
    view;
  if (realization === null || target === null || difference === null) return "";

  const share = fill(ui.indicator.progressShare, {
    percent: progressPercent ?? 0,
  });
  const formattedRealization = formatMonitoringValue(
    realization,
    numberFormat,
    locale,
  );
  const formattedTarget = formatMonitoringValue(target, numberFormat, locale);
  if (difference > 0) {
    return fill(ui.indicator.progressExceeded, {
      difference: formatMonitoringValue(difference, numberFormat, locale),
      realization: formattedRealization,
      share,
      target: formattedTarget,
    });
  }
  if (difference === 0) {
    return fill(ui.indicator.progressExact, {
      realization: formattedRealization,
      share,
      target: formattedTarget,
    });
  }
  return fill(ui.indicator.progressShort, {
    gap: formatMonitoringValue(Math.abs(difference), numberFormat, locale),
    realization: formattedRealization,
    share,
    target: formattedTarget,
  });
}

export function NexusMonitoringIndicator({
  canCorrectRecords,
  onCorrect,
  periodLabel,
  view,
}: {
  canCorrectRecords: boolean;
  onCorrect: (
    record: MonitoringRecordView,
    input: {
      changes: readonly OfficialRecordCorrectionChange[];
      reason: string;
      values: OfficialRecordCorrectionValues;
    },
  ) => Promise<string | undefined>;
  periodLabel: string;
  view: MonitoringIndicatorView;
}) {
  const locale = useLocale();
  const ui = monitoringUiText(locale);
  const [firstPageSize, ...otherPageSizes] = MONITORING_INDICATOR_PAGE_SIZES;
  const pageSizeOption = (size: string) => ({
    label: fill(ui.common.perPageOption, { size }),
    value: size,
  });
  const pageSizeConfig: NexusSelectConfig = {
    defaultValue: MONITORING_INDICATOR_DEFAULT_PAGE_SIZE,
    id: "monitoring-indicator-page-size",
    label: ui.indicator.pagination.pageSizeLabel,
    options: [
      pageSizeOption(firstPageSize),
      ...otherPageSizes.map(pageSizeOption),
    ],
  };

  const [quarterFilter, setQuarterFilter] =
    useState<QuarterFilter>(ALL_QUARTERS);
  const [currentPage, setCurrentPage] = useState(1);
  /*
   * The selected record is referenced by ID, not a copy of its display, so the panel loads the
   * latest value after a correction. If a correction detaches the record from this indicator, the
   * panel closes by itself.
   */
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const selectedRecord =
    view.records.find((record) => record.publicId === selectedRecordId) ?? null;
  const [pageSizeValue, setPageSizeValue] = useState(
    pageSizeConfig.defaultValue,
  );

  const quarterly = view.quarterly;
  const filteredRecords = useMemo(
    () =>
      quarterFilter === ALL_QUARTERS
        ? view.records
        : view.records.filter((record) => record.quarter === quarterFilter),
    [quarterFilter, view.records],
  );

  const pageSize = Number(pageSizeValue);
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const visibleRecords = filteredRecords.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const businessDateColumn = view.businessDateLabel;
  const lowerBusinessDate = lowerFirst(businessDateColumn, locale);
  /*
   * The readiness panel only appears when there is something to explain. When all linked records
   * are already counted, the metric card already states the relation and an extra panel would
   * repeat it.
   */
  const showCountingPanel = view.counting.items.some(
    (item) => item.id !== "counted" && item.value > 0,
  );
  const countedVisible = filteredRecords.filter(
    (record) => record.counting.state === "counted",
  ).length;

  const quarterFilters: readonly { id: QuarterFilter; label: string }[] =
    quarterly.available
      ? [
          { id: ALL_QUARTERS, label: ui.common.allFilter },
          ...quarterly.points.map((point) => ({
            id: point.id as QuarterFilter,
            label: point.label,
          })),
        ]
      : [];

  function changeQuarterFilter(next: QuarterFilter) {
    setQuarterFilter(next);
    setCurrentPage(1);
  }

  const unitSuffix =
    view.numberFormat === "currency_idr"
      ? undefined
      : (view.unit ?? ui.common.recordUnit);
  // Text written by formatMonitoringValue already carries the percent sign
  const textSuffix = view.numberFormat === "percent" ? undefined : unitSuffix;
  const realizationDetail =
    view.realizationMode === "manual"
      ? ui.indicator.metrics.realizationManualDetail
      : view.realizationMode === "derived" && view.counting.linked === 0
        ? ui.indicator.metrics.realizationDerivedDetail
        : fill(ui.indicator.metrics.realizationDetail, {
            count: view.counting.linked,
          });

  return (
    <>
      <div className={styles.indicatorTrail}>
        <NexusWorkspaceBreadcrumb
          locale={locale}
          current={view.id}
          trail={[
            {
              href: nexusMonitoringPeriodHref(
                monitoringHref(locale),
                view.period,
              ),
              label: ui.common.monitoringTitle,
            },
            { href: view.domainHref, label: view.categoryLabel },
          ]}
        />
        <nav
          aria-label={ui.indicator.domainNavAria}
          className={styles.indicatorNav}
        >
          {view.previous ? (
            <Link
              className={styles.indicatorNavLink}
              aria-label={fill(ui.indicator.previousAria, {
                id: view.previous.id,
                label: view.previous.label,
              })}
              href={view.previous.href}
              prefetch={false}
            >
              <ArrowLeftIcon />
              <span>
                <small>{ui.indicator.previousLabel}</small>
                {view.previous.id}
              </span>
            </Link>
          ) : null}
          {view.next ? (
            <Link
              className={styles.indicatorNavLink}
              aria-label={fill(ui.indicator.nextAria, {
                id: view.next.id,
                label: view.next.label,
              })}
              data-align="end"
              href={view.next.href}
              prefetch={false}
            >
              <span>
                <small>{ui.indicator.nextLabel}</small>
                {view.next.id}
              </span>
              <ArrowRightIcon />
            </Link>
          ) : null}
        </nav>
      </div>

      <div className={`${styles.summaryMetricGrid} ${styles.indicatorMetrics}`}>
        <MonitoringMetricCard
          detail={
            view.targetVersion > 0
              ? fill(ui.indicator.metrics.targetDetailVersioned, {
                  period: view.period,
                  version: view.targetVersion,
                })
              : fill(ui.indicator.metrics.targetDetailUnset, {
                  period: view.period,
                })
          }
          fallback={view.targetLiteral ?? ui.common.notAvailable}
          icon="target"
          label={ui.indicator.metrics.annualTarget}
          numberFormat={view.numberFormat}
          tone="blue"
          unit={view.target !== null ? unitSuffix : undefined}
          value={view.target}
          variant="summary"
        />
        <MonitoringMetricCard
          detail={realizationDetail}
          fallback={ui.common.notComputable}
          icon="database"
          label={ui.indicator.metrics.realization}
          numberFormat={view.numberFormat}
          tone="green"
          unit={unitSuffix}
          value={view.realization}
          variant="summary"
        />
        <MonitoringMetricCard
          detail={ui.indicator.metrics.differenceDetail}
          fallback={ui.common.notComputable}
          icon="chart"
          label={ui.indicator.metrics.difference}
          numberFormat={view.numberFormat}
          signDisplay="exceptZero"
          tone="gold"
          unit={unitSuffix}
          value={view.difference}
          variant="summary"
        />
        <MonitoringMetricCard
          detail={view.statusLabel}
          fallback={ui.common.notComputable}
          icon="chart"
          label={ui.indicator.metrics.progress}
          tone="violet"
          unit="%"
          value={view.progressPercent}
          variant="summary"
        />
      </div>

      <div className={styles.indicatorAnalyticsGrid}>
        <MonitoringCard
          actions={
            <span className={styles.summaryChartUnit}>
              {view.unit ?? ui.indicator.quarterly.unitHeader}
            </span>
          }
          description={fill(ui.indicator.quarterly.description, {
            dateField: lowerBusinessDate,
            period: periodLabel,
          })}
          fill
          headingId="monitoring-indicator-quarters"
          title={ui.indicator.quarterly.title}
        >
          {quarterly.available ? (
            <>
              <MonitoringChartFrame
                fluid
                label={fill(ui.indicator.quarterly.chartAria, {
                  breakdown: quarterly.points
                    .map((point) =>
                      fill(ui.common.labelUnitCount, {
                        count: formatMonitoringValue(
                          point.value,
                          view.numberFormat,
                          locale,
                        ),
                        label: point.label,
                        unitLabel: textSuffix ?? "",
                      }).trim(),
                    )
                    .join(", "),
                  count: formatMonitoringValue(
                    view.realization ?? 0,
                    view.numberFormat,
                    locale,
                  ),
                  id: view.id,
                  period: periodLabel,
                })}
              >
                <MonitoringQuarterChart
                  columns={quarterly.points.map((point) => ({
                    id: String(point.id),
                    label: point.label,
                    value: point.value,
                  }))}
                  height={180}
                  locale={locale}
                  numberFormat={view.numberFormat}
                  unitLabel={view.unit ?? ui.common.recordUnit}
                />
              </MonitoringChartFrame>
              <dl className={styles.indicatorQuarterGrid}>
                {quarterly.points.map((point) => (
                  <div key={point.id}>
                    <dt>
                      {point.label}
                      <span>{point.rangeLabel}</span>
                    </dt>
                    <dd>
                      {formatMonitoringValue(
                        point.value,
                        view.numberFormat,
                        locale,
                      )}
                      {textSuffix ? (
                        <>
                          {" "}
                          <small>{textSuffix}</small>
                        </>
                      ) : null}
                    </dd>
                  </div>
                ))}
              </dl>
              {quarterly.undated > 0 ? (
                <MonitoringChartSummary>
                  {canCorrectRecords
                    ? fill(ui.indicator.quarterly.undatedCanCorrect, {
                        count: quarterly.undated,
                        dateField: lowerBusinessDate,
                      })
                    : fill(ui.indicator.quarterly.undatedReadOnly, {
                        count: quarterly.undated,
                        dateField: lowerBusinessDate,
                      })}
                </MonitoringChartSummary>
              ) : null}
            </>
          ) : (
            <MonitoringUnavailable
              description={quarterly.reason}
              title={ui.indicator.quarterly.unavailableTitle}
            />
          )}
        </MonitoringCard>

        <MonitoringCard
          fill
          headingId="monitoring-indicator-calculation"
          title={ui.indicator.calculation.title}
        >
          <MonitoringBadge tone={view.statusTone}>
            {view.statusLabel}
          </MonitoringBadge>
          <p className={styles.indicatorCalculation}>{view.calculation}</p>
          <dl className={styles.ruleList}>
            <div className={styles.ruleItem}>
              <dt>{ui.indicator.calculation.unitLabel}</dt>
              <dd>{view.unit ?? ui.common.notSet}</dd>
            </div>
            <div className={styles.ruleItem}>
              <dt>{ui.indicator.calculation.quarterBasisLabel}</dt>
              <dd>
                {fill(ui.indicator.calculation.quarterBasisValue, {
                  dateField: businessDateColumn,
                })}
              </dd>
            </div>
          </dl>
          <p className={styles.ruleSource}>
            {progressSentence(view, ui, locale) ||
              view.unavailableReason ||
              ui.indicator.calculation.noComparableTarget}
          </p>
        </MonitoringCard>
      </div>

      {showCountingPanel || view.analytics ? (
        <div className={styles.indicatorInsightGrid}>
          {showCountingPanel ? (
            <MonitoringCard
              description={fill(ui.indicator.counting.description, {
                id: view.id,
              })}
              fill
              headingId="monitoring-indicator-counting"
              title={ui.indicator.counting.title}
            >
              <MonitoringDistributionList
                items={view.counting.items}
                valueLabel={(item) =>
                  fill(ui.common.recordCount, { count: item.value })
                }
              />
              <MonitoringChartSummary>
                {view.counting.summary}
              </MonitoringChartSummary>
            </MonitoringCard>
          ) : null}

          {view.analytics ? (
            <MonitoringCard
              description={view.analytics.description}
              fill
              headingId="monitoring-indicator-breakdown"
              title={view.analytics.title}
            >
              <MonitoringComposition
                centerLabel={view.analytics.centerLabel}
                chartLabel={fill(ui.indicator.analyticsChartAria, {
                  breakdown: view.analytics.slices
                    .map((slice) =>
                      fill(ui.common.labelUnitCount, {
                        count: slice.value,
                        label: slice.label,
                        unitLabel:
                          view.analytics?.unitLabel ?? ui.common.recordUnit,
                      }),
                    )
                    .join(", "),
                  id: view.id,
                  population: view.analytics.population,
                  unitLabel: view.analytics.unitLabel,
                })}
                items={view.analytics.slices}
                unitLabel={view.analytics.unitLabel}
                variant="centered"
              />
            </MonitoringCard>
          ) : null}
        </div>
      ) : null}

      <div className={styles.summaryUpdates}>
        <MonitoringCard
          actions={
            <NexusWorkspaceLinkButton href={view.houseHref} tone="secondary">
              {fill(ui.common.openTarget, { label: view.houseLabel })}
            </NexusWorkspaceLinkButton>
          }
          description={fill(ui.indicator.records.description, {
            id: view.id,
            period: periodLabel,
          })}
          headingId="monitoring-indicator-records"
          inlineHeader={false}
          title={ui.indicator.records.title}
        >
          {view.records.length === 0 ? (
            <MonitoringUnavailable
              description={fill(ui.indicator.records.emptyDescription, {
                id: view.id,
              })}
              title={ui.indicator.records.emptyTitle}
            />
          ) : (
            <>
              {quarterFilters.length > 0 ? (
                <fieldset className={styles.segment}>
                  <legend className={styles.visuallyHidden}>
                    {ui.indicator.records.quarterFilterLegend}
                  </legend>
                  {quarterFilters.map((filter) => (
                    <button
                      aria-pressed={filter.id === quarterFilter}
                      data-active={filter.id === quarterFilter}
                      key={filter.id}
                      onClick={() => changeQuarterFilter(filter.id)}
                      type="button"
                    >
                      {filter.label}
                    </button>
                  ))}
                </fieldset>
              ) : null}
              <div className={styles.indicatorRecordsTable}>
                <NexusWorkspaceRecordTable
                  locale={locale}
                  caption={fill(ui.indicator.records.tableCaption, {
                    id: view.id,
                    period: periodLabel,
                  })}
                  columns={[
                    {
                      id: "record",
                      label: ui.indicator.records.columns.record,
                      primary: true,
                    },
                    {
                      id: "counting",
                      label: ui.indicator.records.columns.counting,
                    },
                    { id: "date", label: businessDateColumn },
                    {
                      id: "evidence",
                      label: ui.indicator.records.columns.evidence,
                    },
                    {
                      id: "quality",
                      label: ui.indicator.records.columns.quality,
                    },
                    {
                      id: "action",
                      label: ui.indicator.records.columns.action,
                    },
                  ]}
                  empty={
                    <NexusWorkspaceEmptyState
                      locale={locale}
                      description={fill(
                        ui.indicator.records.filteredEmptyDescription,
                        { id: view.id },
                      )}
                      onResetFilters={() => changeQuarterFilter(ALL_QUARTERS)}
                      title={ui.indicator.records.filteredEmptyTitle}
                    />
                  }
                  pagination={
                    filteredRecords.length >
                    Number(MONITORING_INDICATOR_DEFAULT_PAGE_SIZE) ? (
                      <NexusTablePagination
                        currentPage={safePage}
                        itemCount={filteredRecords.length}
                        navigationLabel={
                          ui.indicator.pagination.navigationLabel
                        }
                        nextPageLabel={ui.common.nextPage}
                        onPageChange={setCurrentPage}
                        onPageSizeChange={(value) => {
                          setPageSizeValue(value);
                          setCurrentPage(1);
                        }}
                        pageLabel={ui.common.pageLabel}
                        pageSizeConfig={pageSizeConfig}
                        pageSizeValue={pageSizeValue}
                        previousPageLabel={ui.common.previousPage}
                        rangePrefix={ui.common.rangePrefix}
                        totalUnit={ui.common.recordUnit}
                      />
                    ) : null
                  }
                  rows={visibleRecords.map((record) => {
                    const dateCell = record.businessDateLabel ? (
                      <span
                        className={styles.indicatorRecordDate}
                        key={`${record.publicId}-date`}
                      >
                        <strong>{record.businessDateLabel}</strong>
                        <small>{record.quarterLabel}</small>
                      </span>
                    ) : (
                      <span
                        className={styles.summaryUpdatePlain}
                        key={`${record.publicId}-date`}
                      >
                        {ui.common.notRecorded}
                      </span>
                    );
                    const evidenceBadge = (
                      <NexusWorkspaceTableBadge
                        key={`${record.publicId}-evidence`}
                        tone={record.evidenceTone}
                      >
                        {record.evidenceLabel}
                      </NexusWorkspaceTableBadge>
                    );

                    return {
                      cells: {
                        action: (
                          <NexusWorkspaceTableAction
                            label={fill(ui.indicator.records.viewDetailAria, {
                              title: record.title,
                            })}
                            onClick={() => setSelectedRecordId(record.publicId)}
                          >
                            {ui.indicator.records.detailButton}
                          </NexusWorkspaceTableAction>
                        ),
                        counting: (
                          <NexusWorkspaceTableBadge
                            key={`${record.publicId}-counting`}
                            tone={record.counting.tone}
                          >
                            {record.counting.label}
                          </NexusWorkspaceTableBadge>
                        ),
                        date: dateCell,
                        evidence: evidenceBadge,
                        quality: (
                          <NexusWorkspaceTableBadge
                            tone={
                              record.quality === "complete"
                                ? "success"
                                : "waiting"
                            }
                          >
                            {
                              officialRecordsText(locale).quality[
                                record.quality
                              ]
                            }
                          </NexusWorkspaceTableBadge>
                        ),
                        record: (
                          <NexusWorkspaceTablePrimary
                            onClick={() => setSelectedRecordId(record.publicId)}
                            subtitle={`${displayRecordId(record.publicId)} · ${record.subtitle}`}
                            title={record.title}
                          />
                        ),
                      },
                      id: record.publicId,
                      mobile: (
                        <NexusWorkspaceMobileCard
                          action={
                            <NexusWorkspaceTableAction
                              label={fill(ui.indicator.records.viewDetailAria, {
                                title: record.title,
                              })}
                              onClick={() =>
                                setSelectedRecordId(record.publicId)
                              }
                            >
                              {ui.indicator.records.detailButton}
                            </NexusWorkspaceTableAction>
                          }
                          eyebrow={
                            <>
                              <NexusWorkspaceTableBadge
                                tone={record.counting.tone}
                              >
                                {record.counting.label}
                              </NexusWorkspaceTableBadge>
                              <span className={styles.summaryUpdateTime}>
                                {displayRecordId(record.publicId)}
                              </span>
                            </>
                          }
                          meta={
                            <dl>
                              <div>
                                <dt>{businessDateColumn}</dt>
                                <dd>
                                  {record.businessDateLabel
                                    ? `${record.businessDateLabel} · ${record.quarterLabel}`
                                    : ui.common.notRecorded}
                                </dd>
                              </div>
                              <div>
                                <dt>{ui.indicator.records.columns.evidence}</dt>
                                <dd>{record.evidenceLabel}</dd>
                              </div>
                              <div>
                                <dt>{ui.indicator.records.columns.quality}</dt>
                                <dd>
                                  {
                                    officialRecordsText(locale).quality[
                                      record.quality
                                    ]
                                  }
                                </dd>
                              </div>
                              {record.counting.reason ? (
                                <div>
                                  <dt>{ui.indicator.records.reasonLabel}</dt>
                                  <dd>{record.counting.reason}</dd>
                                </div>
                              ) : null}
                            </dl>
                          }
                          title={record.title}
                        >
                          <p className={styles.summaryUpdateId}>
                            {record.subtitle}
                          </p>
                        </NexusWorkspaceMobileCard>
                      ),
                    };
                  })}
                />
              </div>
              <MonitoringChartSummary>
                {quarterFilter === ALL_QUARTERS
                  ? fill(ui.indicator.records.summaryAll, {
                      counted: countedVisible,
                      id: view.id,
                      period: periodLabel,
                      total: filteredRecords.length,
                    })
                  : fill(ui.indicator.records.summaryFiltered, {
                      counted: countedVisible,
                      id: view.id,
                      period: periodLabel,
                      realization: view.realization ?? 0,
                      total: filteredRecords.length,
                    })}
              </MonitoringChartSummary>
            </>
          )}
        </MonitoringCard>
      </div>

      <details className={styles.indicatorReferences}>
        <summary>{ui.indicator.rules.summaryTitle}</summary>
        <div>
          <MonitoringCard
            description={ui.indicator.rules.cardDescription}
            headingId="monitoring-indicator-rule"
            title={ui.indicator.rules.cardTitle}
          >
            <dl className={styles.ruleList}>
              <div className={styles.ruleItem}>
                <dt>{ui.indicator.rules.unitLabel}</dt>
                <dd>{view.unit ?? ui.common.notSet}</dd>
              </div>
              <div className={styles.ruleItem}>
                <dt>{ui.indicator.rules.definitionLabel}</dt>
                <dd>{view.definition}</dd>
              </div>
              <div className={styles.ruleItem}>
                <dt>{ui.indicator.rules.purposeLabel}</dt>
                <dd>{view.purpose}</dd>
              </div>
              <div className={styles.ruleItem}>
                <dt>{ui.indicator.rules.calculationLabel}</dt>
                <dd>{view.calculation}</dd>
              </div>
              <div className={styles.ruleItem}>
                <dt>{ui.indicator.rules.quarterBasisLabel}</dt>
                <dd>
                  {fill(ui.indicator.rules.quarterBasisDetail, {
                    dateField: businessDateColumn,
                  })}
                </dd>
              </div>
              <div className={styles.ruleItem}>
                <dt>{ui.indicator.rules.evidenceLabel}</dt>
                <dd>
                  {view.evidenceValue ??
                    ui.indicator.rules.noEvidenceRequirement}
                </dd>
              </div>
            </dl>
          </MonitoringCard>
        </div>
      </details>
      {selectedRecord ? (
        <MonitoringRecordDetail
          businessDateLabel={businessDateColumn}
          canCorrect={canCorrectRecords}
          indicatorId={view.id}
          onClose={() => setSelectedRecordId(null)}
          onCorrect={(input) => onCorrect(selectedRecord, input)}
          record={selectedRecord}
        />
      ) : null}
    </>
  );
}
