"use client";

import {
  MONITORING_UPDATES_DEFAULT_PAGE_SIZE,
  MONITORING_UPDATES_PAGE_SIZES,
} from "@configs/limits";
import { type CSSProperties, useState } from "react";
import { NexusTablePagination } from "@/components/workspace/table-pagination";
import { NexusWorkspaceEmptyState } from "@/components/workspace/workspace-elements";
import { displayRecordId } from "@/components/workspace/workspace-format";
import {
  NexusWorkspaceMobileCard,
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableBadge,
  NexusWorkspaceTablePrimary,
} from "@/components/workspace/workspace-records";
import type { NexusSelectConfig } from "@/components/workspace/workspace-select";
import styles from "@/features/monitoring/monitoring.module.css";
import { kmCategoryLabel } from "@/features/monitoring/monitoring-core-text";
import {
  type NexusMonitoringDomainId,
  nexusMonitoringDomainIdentity,
} from "@/features/monitoring/monitoring-domains";
import {
  MonitoringCard,
  MonitoringIcon,
} from "@/features/monitoring/monitoring-ui";
import { monitoringUiText } from "@/features/monitoring/monitoring-ui-text";
import type { NexusMonitoringUpdate } from "@/features/monitoring/monitoring-updates";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";

function joinedLabels(labels: readonly string[], fallback: string) {
  return labels.length > 0 ? labels.join(", ") : fallback;
}

function DomainCell({
  domains,
  emptyLabel,
  locale,
}: {
  domains: NexusMonitoringUpdate["domains"];
  emptyLabel: string;
  locale: Locale;
}) {
  if (domains.length === 0) {
    return <span className={styles.summaryUpdatePlain}>{emptyLabel}</span>;
  }

  return (
    <span className={styles.summaryUpdateDomains}>
      {domains.map((domain) => {
        const identity = nexusMonitoringDomainIdentity(
          domain as NexusMonitoringDomainId,
          locale,
        );
        return (
          <span
            className={styles.summaryUpdateDomain}
            key={domain}
            style={{ "--domain-accent": identity.accent } as CSSProperties}
          >
            <span aria-hidden="true">
              <MonitoringIcon name={identity.icon} />
            </span>
            {kmCategoryLabel(domain, locale)}
          </span>
        );
      })}
    </span>
  );
}

export function NexusMonitoringRecentUpdates({
  description,
  emptyDescription,
  headingId = "monitoring-summary-recent-updates",
  title,
  updates,
}: {
  description?: string;
  emptyDescription?: string;
  headingId?: string;
  title?: string;
  updates: readonly NexusMonitoringUpdate[];
}) {
  const locale = useLocale();
  const ui = monitoringUiText(locale);
  const [firstPageSize, ...otherPageSizes] = MONITORING_UPDATES_PAGE_SIZES;
  const pageSizeOption = (size: string) => ({
    label: fill(ui.common.perPageOption, { size }),
    value: size,
  });
  const pageSizeConfig: NexusSelectConfig = {
    defaultValue: MONITORING_UPDATES_DEFAULT_PAGE_SIZE,
    id: "monitoring-update-page-size",
    label: ui.recentUpdates.pagination.pageSizeLabel,
    options: [
      pageSizeOption(firstPageSize),
      ...otherPageSizes.map(pageSizeOption),
    ],
  };
  const resolvedDescription =
    description ?? ui.recentUpdates.defaultDescription;
  const resolvedEmptyDescription =
    emptyDescription ?? ui.recentUpdates.defaultEmptyDescription;
  const resolvedTitle = title ?? ui.recentUpdates.defaultTitle;

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSizeValue, setPageSizeValue] = useState(
    pageSizeConfig.defaultValue,
  );
  const pageSize = Number(pageSizeValue);
  const totalPages = Math.max(1, Math.ceil(updates.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const visibleUpdates = updates.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  return (
    <div className={styles.summaryUpdates}>
      <MonitoringCard
        description={resolvedDescription}
        headingId={headingId}
        title={resolvedTitle}
      >
        <div className={styles.summaryUpdatesTable}>
          <NexusWorkspaceRecordTable
            locale={locale}
            caption={ui.recentUpdates.tableCaption}
            columns={[
              { id: "updated", label: ui.recentUpdates.columns.updated },
              {
                id: "record",
                label: ui.recentUpdates.columns.record,
                primary: true,
              },
              { id: "domain", label: ui.recentUpdates.columns.domain },
              { id: "indicator", label: ui.recentUpdates.columns.indicator },
              { id: "source", label: ui.recentUpdates.columns.source },
            ]}
            empty={
              <NexusWorkspaceEmptyState
                locale={locale}
                description={resolvedEmptyDescription}
                title={ui.recentUpdates.emptyTitle}
              />
            }
            pagination={
              <NexusTablePagination
                currentPage={safePage}
                itemCount={updates.length}
                navigationLabel={ui.recentUpdates.pagination.navigationLabel}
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
                totalUnit={ui.recentUpdates.pagination.totalUnit}
              />
            }
            rows={visibleUpdates.map((update) => {
              const indicatorLabel = joinedLabels(
                update.indicatorIds,
                ui.recentUpdates.noIndicator,
              );
              const recordCode = fill(ui.recentUpdates.recordCode, {
                code: displayRecordId(update.id),
              });
              const sourceBadge = (
                <NexusWorkspaceTableBadge
                  key={`${update.id}-source`}
                  tone="info"
                >
                  {update.sourceLabel}
                </NexusWorkspaceTableBadge>
              );

              return {
                cells: {
                  domain: (
                    <DomainCell
                      domains={update.domains}
                      emptyLabel={ui.recentUpdates.noDomain}
                      locale={locale}
                    />
                  ),
                  indicator: (
                    <span className={styles.summaryUpdateIndicators}>
                      {indicatorLabel}
                    </span>
                  ),
                  record: (
                    <NexusWorkspaceTablePrimary
                      subtitle={recordCode}
                      title={update.title}
                    />
                  ),
                  source: sourceBadge,
                  updated: (
                    <span className={styles.summaryUpdateTime}>
                      {update.updatedAt}
                    </span>
                  ),
                },
                id: update.id,
                mobile: (
                  <NexusWorkspaceMobileCard
                    action={null}
                    eyebrow={
                      <>
                        {sourceBadge}
                        <span className={styles.summaryUpdateTime}>
                          {update.updatedAt}
                        </span>
                      </>
                    }
                    meta={
                      <dl>
                        <div>
                          <dt>{ui.recentUpdates.columns.domain}</dt>
                          <dd>
                            <DomainCell
                              domains={update.domains}
                              emptyLabel={ui.recentUpdates.noDomain}
                              locale={locale}
                            />
                          </dd>
                        </div>
                        <div>
                          <dt>{ui.recentUpdates.mobileIndicatorLabel}</dt>
                          <dd>{indicatorLabel}</dd>
                        </div>
                      </dl>
                    }
                    title={update.title}
                  >
                    <p className={styles.summaryUpdateId}>{recordCode}</p>
                  </NexusWorkspaceMobileCard>
                ),
              };
            })}
          />
        </div>
      </MonitoringCard>
    </div>
  );
}
