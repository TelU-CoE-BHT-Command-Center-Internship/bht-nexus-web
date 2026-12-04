"use client";

import {
  AUDIT_REVIEW_DEFAULT_PAGE_SIZE,
  AUDIT_REVIEW_PAGE_SIZES,
} from "@configs/limits";
import dynamic from "next/dynamic";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { NexusTablePagination } from "@/components/workspace/table-pagination";
import {
  NexusWorkspaceSearch,
  NexusWorkspaceTabs,
  NexusWorkspaceToolbar,
} from "@/components/workspace/workspace-controls";
import {
  NexusWorkspaceButton,
  NexusWorkspaceEmptyState,
  NexusWorkspaceLinkButton,
  NexusWorkspaceLoadError,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import {
  compareTimestamps,
  formatAuditTimestamp,
} from "@/components/workspace/workspace-format";
import {
  NexusWorkspaceMetrics,
  NexusWorkspacePage,
} from "@/components/workspace/workspace-page";
import {
  NexusWorkspaceMobileAction,
  NexusWorkspaceMobileCard,
  NexusWorkspaceMobileSubtitle,
  type NexusWorkspaceRecordColumn,
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableAction,
  NexusWorkspaceTableBadge,
  NexusWorkspaceTablePrimary,
  NexusWorkspaceTableSignal,
} from "@/components/workspace/workspace-records";
import {
  type NexusSelectConfig,
  type NexusSelectOption,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { NexusWorkspaceTableSection } from "@/components/workspace/workspace-table";
import styles from "@/features/audit-review/audit-review.module.css";
import type {
  AuditDecisionKind,
  AuditKpiResolution,
  AuditReviewCategory,
  AuditReviewRecord,
  AuditReviewSource,
  AuditReviewStatus,
} from "@/features/audit-review/audit-review-content";
import {
  auditCurrentValue,
  auditEffectiveSubtitle,
  auditEffectiveTitle,
  auditEvaluationPeriodLabel,
  auditStatusLabel,
} from "@/features/audit-review/audit-review-drawer-model";
import {
  type AuditReviewText,
  auditReviewText,
} from "@/features/audit-review/audit-review-text";
import {
  revisionReason,
  serverDecisionFor,
  serverReviewCapabilities,
  useNexusReviewQueue,
} from "@/features/audit-review/review-server";
import {
  type AuditRuntimeState,
  initialAuditRuntimeState,
  useNexusReviewSession,
} from "@/features/review-session/review-session";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { workspaceHref } from "@/lib/nexus-routes";

const NexusAuditReviewDrawer = dynamic(() =>
  import("@/features/audit-review/audit-review-drawer").then(
    (module) => module.NexusAuditReviewDrawer,
  ),
);

const sourceOrder: AuditReviewSource[] = [
  "sinta",
  "scholar",
  "document",
  "manual",
];

const categoryIds: readonly AuditReviewCategory[] = [
  "publication_conference",
  "research_business",
  "community_service",
  "innovation_ip",
  "academic_hr",
  "activity_governance",
];

function ReviewIcon({ name }: { name: "completed" | "fix" | "waiting" }) {
  if (name === "completed")
    return (
      <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
        <path d="M5 12.5 9.2 17 19 7" />
        <circle cx="12" cy="12" r="9" />
      </svg>
    );
  if (name === "fix")
    return (
      <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
        <path d="m7 17 1.2-4.2L16 5l3 3-7.8 7.8zM14.5 6.5l3 3" />
      </svg>
    );
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </svg>
  );
}

function statusTone(status: AuditReviewStatus) {
  if (status === "completed") return "success" as const;
  if (status === "needs_fix") return "danger" as const;
  return "waiting" as const;
}

function sourceTone(source: AuditReviewSource) {
  if (source === "sinta") return "success" as const;
  if (source === "scholar") return "info" as const;
  if (source === "document") return "waiting" as const;
  return "neutral" as const;
}

function actionLabel(
  status: AuditReviewStatus,
  labels: AuditReviewText["page"]["actionLabels"],
) {
  if (status === "completed") return labels.viewResults;
  if (status === "needs_fix") return labels.viewStatus;
  return labels.review;
}

function searchableText(record: AuditReviewRecord, state: AuditRuntimeState) {
  return [
    record.id,
    record.provenance.sourceKey ?? "",
    auditEffectiveTitle(record, state),
    auditEffectiveSubtitle(record, state),
    record.typeLabel,
    record.categoryLabel,
    record.owner,
    record.primaryPerson,
    ...record.kpiLinks.flatMap((item) => [
      item.indicator.category,
      item.indicator.id,
      item.indicator.label,
    ]),
    ...record.fields.flatMap((item) => [
      item.label,
      auditCurrentValue(record, state, item.id),
    ]),
    ...record.evidence.flatMap((item) => [item.label, item.reference]),
  ]
    .join(" ")
    .toLowerCase();
}

export function NexusAuditReview({
  initialRecordId,
}: {
  initialRecordId?: string;
}) {
  const locale = useLocale();
  const intl = INTL_LOCALE[locale];
  const text = auditReviewText(locale);
  const copy = text.page;
  const unsetPeriod = text.drawer.evaluationPeriodUnset;

  const columns = useMemo<readonly NexusWorkspaceRecordColumn[]>(
    () => [
      { id: "primary", label: copy.table.columns.primary, primary: true },
      { id: "type", label: copy.table.columns.type },
      { id: "source", label: copy.table.columns.source },
      { id: "signal", label: copy.table.columns.signal },
      { id: "owner", label: copy.table.columns.owner },
      { id: "period", label: copy.table.columns.period },
      { id: "status", label: copy.table.columns.status },
      { id: "action", label: copy.table.columns.action },
    ],
    [copy.table.columns],
  );

  const statusConfig = useMemo<NexusSelectConfig>(
    () => ({
      defaultValue: "all",
      id: "status",
      label: copy.filters.statusLabel,
      options: [
        { label: copy.filters.allStatuses, value: "all" },
        { label: copy.statuses.waiting, tone: "waiting", value: "waiting" },
        {
          label: copy.statuses.needs_fix,
          tone: "needs-fix",
          value: "needs_fix",
        },
        {
          label: copy.statuses.completed,
          tone: "completed",
          value: "completed",
        },
      ],
    }),
    [copy.filters.allStatuses, copy.filters.statusLabel, copy.statuses],
  );

  const sortConfig = useMemo<NexusSelectConfig>(
    () => ({
      defaultValue: "newest",
      id: "sort",
      label: copy.filters.sortLabel,
      options: [
        { label: copy.filters.sortNewest, value: "newest" },
        { label: copy.filters.sortOldest, value: "oldest" },
        { label: copy.filters.sortTitle, value: "title" },
      ],
    }),
    [copy.filters],
  );

  const pageSizeConfig = useMemo<NexusSelectConfig>(() => {
    const [firstSize, ...restSizes] = AUDIT_REVIEW_PAGE_SIZES;
    return {
      defaultValue: AUDIT_REVIEW_DEFAULT_PAGE_SIZE,
      id: "page-size",
      label: copy.filters.pageSizeLabel,
      options: [
        {
          label: fill(copy.filters.pageSizeOption, { size: firstSize }),
          value: firstSize,
        },
        ...restSizes.map((size) => ({
          label: fill(copy.filters.pageSizeOption, { size }),
          value: size,
        })),
      ],
    };
  }, [copy.filters.pageSizeLabel, copy.filters.pageSizeOption]);

  const reviewSession = useNexusReviewSession();
  const queue = useNexusReviewQueue(reviewSession.actor);
  const { ensureDetails, loadComparison } = queue;
  const records = queue.records;
  const runtime = queue.runtime;
  const isQueueLoading = queue.state === "loading";
  const stateFor = (record: AuditReviewRecord) =>
    runtime[record.id] ?? initialAuditRuntimeState(record);
  const [source, setSource] = useState<AuditReviewSource | "all">("all");
  const [status, setStatus] = useState<AuditReviewStatus | "all">("all");
  const [category, setCategory] = useState<AuditReviewCategory | "all">("all");
  const [period, setPeriod] = useState("all");
  const [sort, setSort] = useState("newest");
  const [query, setQuery] = useState("");
  const [openFilterId, setOpenFilterId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSizeValue, setPageSizeValue] = useState(
    AUDIT_REVIEW_DEFAULT_PAGE_SIZE,
  );
  // `undefined` means the user has not chosen; a direct link is opened after the queue has loaded.
  const [chosenId, setChosenId] = useState<string | null>();
  const deferredQuery = useDeferredValue(query);
  const requestedRecordExists = records.some(
    (record) => record.id === initialRecordId,
  );
  const openId =
    chosenId === undefined
      ? queue.state === "ready" && requestedRecordExists
        ? (initialRecordId ?? null)
        : null
      : chosenId;

  const counts = useMemo(() => {
    const statuses = records.map(
      (record) => runtime[record.id]?.status ?? record.status,
    );
    return {
      completed: statuses.filter((value) => value === "completed").length,
      needsFix: statuses.filter((value) => value === "needs_fix").length,
      waiting: statuses.filter((value) => value === "waiting").length,
    };
  }, [records, runtime]);

  const sourceTabs = useMemo(
    () => [
      { count: records.length, id: "all", label: copy.tabs.allSources },
      ...sourceOrder
        .filter((sourceId) =>
          records.some((record) => record.source === sourceId),
        )
        .map((sourceId) => ({
          count: records.filter((record) => record.source === sourceId).length,
          id: sourceId,
          label: copy.sources[sourceId],
        })),
    ],
    [copy.sources, copy.tabs.allSources, records],
  );

  const categoryConfig = useMemo<NexusSelectConfig>(() => {
    const visibleOptions: [NexusSelectOption, ...NexusSelectOption[]] = [
      { label: copy.filters.allCategories, value: "all" },
      ...categoryIds
        .filter((categoryId) =>
          records.some((record) => record.category === categoryId),
        )
        .map((categoryId) => ({
          label: copy.categories[categoryId],
          value: categoryId,
        })),
    ];

    return {
      defaultValue: "all",
      id: "category",
      label: copy.filters.categoryLabel,
      options: visibleOptions,
    };
  }, [
    copy.categories,
    copy.filters.allCategories,
    copy.filters.categoryLabel,
    records,
  ]);

  const periodConfig = useMemo<NexusSelectConfig>(() => {
    const periods = Array.from(
      new Set(
        records.map((record) =>
          auditEvaluationPeriodLabel(record, unsetPeriod),
        ),
      ),
    ).sort((first, second) => second.localeCompare(first, intl));

    return {
      defaultValue: "all",
      id: "period",
      label: copy.filters.periodLabel,
      options: [
        { label: copy.filters.allPeriods, value: "all" },
        ...periods.map((value) => ({ label: value, value })),
      ],
    };
  }, [
    copy.filters.allPeriods,
    copy.filters.periodLabel,
    intl,
    records,
    unsetPeriod,
  ]);

  const filtered = useMemo(() => {
    const needle = deferredQuery.trim().toLowerCase();
    const next = records.filter((record) => {
      const recordState =
        runtime[record.id] ?? initialAuditRuntimeState(record);
      const effectiveStatus = recordState.status;
      return (
        (source === "all" || record.source === source) &&
        (status === "all" || effectiveStatus === status) &&
        (category === "all" || record.category === category) &&
        (period === "all" ||
          auditEvaluationPeriodLabel(record, unsetPeriod) === period) &&
        (needle.length === 0 ||
          searchableText(record, recordState).includes(needle))
      );
    });

    return next.toSorted((a, b) =>
      sort === "title"
        ? auditEffectiveTitle(
            a,
            runtime[a.id] ?? initialAuditRuntimeState(a),
          ).localeCompare(
            auditEffectiveTitle(
              b,
              runtime[b.id] ?? initialAuditRuntimeState(b),
            ),
            intl,
          )
        : sort === "oldest"
          ? compareTimestamps(a.discoveredAt, b.discoveredAt)
          : compareTimestamps(a.discoveredAt, b.discoveredAt, "descending"),
    );
  }, [
    category,
    deferredQuery,
    intl,
    period,
    records,
    runtime,
    sort,
    source,
    status,
    unsetPeriod,
  ]);

  const pageSize = Number(pageSizeValue);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const visible = filtered.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const selected = records.find((record) => record.id === openId);
  const selectedState = selected ? stateFor(selected) : undefined;
  const selectedDetail = openId ? queue.details[openId] : undefined;
  const selectedComparison = openId ? queue.comparisons[openId] : undefined;
  const requestedRecordIsMissing = Boolean(
    initialRecordId && queue.state === "ready" && !requestedRecordExists,
  );
  const hasActiveFilters =
    source !== "all" ||
    status !== "all" ||
    category !== "all" ||
    period !== "all" ||
    sort !== "newest" ||
    query.length > 0;

  // Detail is only read for the opened case; queue rows use the candidate content the list already
  // carries.
  useEffect(() => {
    if (!openId) return;
    ensureDetails([openId]);
    loadComparison(openId);
  }, [ensureDetails, loadComparison, openId]);

  const resetFilters = () => {
    setSource("all");
    setStatus("all");
    setCategory("all");
    setPeriod("all");
    setSort("newest");
    setQuery("");
    setCurrentPage(1);
  };

  const decide = async (
    record: AuditReviewRecord,
    kind: AuditDecisionKind,
    note: string,
    fieldIds: string[],
    targetRecordId?: string,
    kpiResolution?: AuditKpiResolution,
  ) => {
    const currentState = stateFor(record);
    const recordCapabilities = serverReviewCapabilities(
      reviewSession.capabilities,
      currentState,
    );
    const decisionIsAllowed =
      kind === "changes_requested"
        ? recordCapabilities.canRequestChanges
        : kind === "rejected"
          ? recordCapabilities.canReject
          : recordCapabilities.canApprove;
    if (!decisionIsAllowed) {
      return copy.decisionErrors.notAllowed;
    }
    const decision = serverDecisionFor(
      kind,
      currentState.matches.find((match) => match.id === targetRecordId),
    );
    if (!decision) {
      return copy.decisionErrors.notApplicable;
    }
    const fieldLabels = record.fields
      .filter((field) => fieldIds.includes(field.id))
      .map((field) => field.label);
    const error = await queue.decide(record.id, {
      ...decision,
      kmResolution:
        decision.decision === "approve" && kpiResolution
          ? {
              indicators:
                kpiResolution.status === "changed"
                  ? kpiResolution.indicatorIds
                  : [],
              status: kpiResolution.status,
            }
          : undefined,
      reason:
        kind === "changes_requested"
          ? revisionReason(note, fieldLabels, text.server.revisionFieldsNote)
          : note,
    });
    if (!error) setCurrentPage(1);
    return error;
  };

  const resubmit = async (
    record: AuditReviewRecord,
    values: Record<string, string>,
    evidenceNote: string,
  ) => {
    if (
      !serverReviewCapabilities(reviewSession.capabilities, stateFor(record))
        .canSubmitCorrection
    ) {
      return copy.decisionErrors.cannotSubmitCorrection;
    }
    const error = await queue.correct(record, values, evidenceNote);
    if (!error) setCurrentPage(1);
    return error;
  };

  const rows = visible.map((record) => {
    const effectiveState = stateFor(record);
    const effectiveStatus = effectiveState.status;
    const recordCapabilities = serverReviewCapabilities(
      reviewSession.capabilities,
      effectiveState,
    );
    const visibleActionLabel =
      effectiveStatus === "waiting" && !recordCapabilities.canReview
        ? copy.actionLabels.viewStatus
        : actionLabel(effectiveStatus, copy.actionLabels);
    const effectiveTitle = auditEffectiveTitle(record, effectiveState);
    const signal =
      effectiveStatus === "completed" && effectiveState.decision
        ? {
            primary: copy.signals.decisionRecorded,
            secondary: effectiveState.decision.label,
            tone: "neutral" as const,
          }
        : effectiveState.correction && effectiveStatus === "waiting"
          ? {
              primary: fill(copy.signals.versionResubmitted, {
                version: effectiveState.version.toLocaleString(intl),
              }),
              secondary: copy.signals.changesWaitingVerification,
              tone: "info" as const,
            }
          : record.signal;
    const open = () => setChosenId(record.id);
    const actionAria = fill(copy.actionAria, {
      action: visibleActionLabel,
      title: effectiveTitle,
    });
    const action = (
      <NexusWorkspaceTableAction
        key={`${record.id}-action`}
        label={actionAria}
        onClick={open}
      >
        {visibleActionLabel}
      </NexusWorkspaceTableAction>
    );
    const periodLabel = auditEvaluationPeriodLabel(record, unsetPeriod);
    const statusText = auditStatusLabel(effectiveStatus, copy.statuses);

    return {
      id: record.id,
      cells: {
        action,
        owner: record.owner,
        period: periodLabel,
        primary: (
          <NexusWorkspaceTablePrimary
            onClick={open}
            subtitle={auditEffectiveSubtitle(record, effectiveState)}
            title={effectiveTitle}
          />
        ),
        signal: (
          <NexusWorkspaceTableSignal
            primary={signal.primary}
            secondary={signal.secondary}
            tone={signal.tone}
          />
        ),
        source: (
          <NexusWorkspaceTableBadge tone={sourceTone(record.source)}>
            {record.sourceLabel}
          </NexusWorkspaceTableBadge>
        ),
        status: (
          <NexusWorkspaceTableBadge tone={statusTone(effectiveStatus)}>
            {statusText}
          </NexusWorkspaceTableBadge>
        ),
        type: record.typeLabel,
      },
      mobile: (
        <NexusWorkspaceMobileCard
          action={
            <NexusWorkspaceMobileAction label={actionAria} onClick={open}>
              {visibleActionLabel}
            </NexusWorkspaceMobileAction>
          }
          eyebrow={
            <>
              <NexusWorkspaceTableBadge tone={sourceTone(record.source)}>
                {record.sourceLabel}
              </NexusWorkspaceTableBadge>
              <NexusWorkspaceTableBadge tone={statusTone(effectiveStatus)}>
                {statusText}
              </NexusWorkspaceTableBadge>
            </>
          }
          meta={
            <dl>
              <div>
                <dt>{copy.mobileLabels.type}</dt>
                <dd>{record.typeLabel}</dd>
              </div>
              <div>
                <dt>{copy.mobileLabels.signal}</dt>
                <dd>{signal.primary}</dd>
              </div>
              <div>
                <dt>{copy.mobileLabels.owner}</dt>
                <dd>{record.owner}</dd>
              </div>
              <div>
                <dt>{copy.mobileLabels.period}</dt>
                <dd>{periodLabel}</dd>
              </div>
            </dl>
          }
          title={effectiveTitle}
        >
          <NexusWorkspaceMobileSubtitle>
            {auditEffectiveSubtitle(record, effectiveState)}
          </NexusWorkspaceMobileSubtitle>
        </NexusWorkspaceMobileCard>
      ),
    };
  });

  if (requestedRecordIsMissing) {
    return (
      <NexusWorkspacePage
        description={copy.description}
        descriptionId="audit-review-description"
        title={copy.title}
        titleId="audit-review-title"
      >
        <NexusWorkspaceState
          actions={
            <NexusWorkspaceLinkButton
              href={workspaceHref(locale, "reviews")}
              tone="primary"
            >
              {copy.missingRecord.backButton}
            </NexusWorkspaceLinkButton>
          }
          description={copy.missingRecord.description}
          eyebrow={copy.missingRecord.eyebrow}
          title={copy.missingRecord.title}
        />
      </NexusWorkspacePage>
    );
  }

  return (
    <NexusWorkspacePage
      description={copy.description}
      descriptionId="audit-review-description"
      meta={
        queue.loadedAt
          ? fill(copy.updatedLabel, {
              time: formatAuditTimestamp(queue.loadedAt, locale),
            })
          : undefined
      }
      title={copy.title}
      titleId="audit-review-title"
    >
      <NexusWorkspaceMetrics
        locale={locale}
        metrics={[
          {
            icon: <ReviewIcon name="waiting" />,
            id: "waiting",
            label: copy.metrics.waitingLabel,
            tone: "waiting",
            unit: copy.metrics.unit,
            value: isQueueLoading ? null : counts.waiting,
          },
          {
            icon: <ReviewIcon name="fix" />,
            id: "fix",
            label: copy.metrics.fixLabel,
            tone: "needs-fix",
            unit: copy.metrics.unit,
            value: isQueueLoading ? null : counts.needsFix,
          },
          {
            icon: <ReviewIcon name="completed" />,
            id: "completed",
            label: copy.metrics.completedLabel,
            tone: "completed",
            unit: copy.metrics.unit,
            value: isQueueLoading ? null : counts.completed,
          },
        ]}
        unavailable={queue.state === "error"}
      />

      <section aria-labelledby="audit-queue-title" className={styles.queue}>
        <div className={styles.queueIntro}>
          <div>
            <span className={styles.queueEyebrow}>
              {copy.queueIntro.eyebrow}
            </span>
            <h3 id="audit-queue-title">{copy.queueIntro.title}</h3>
            <p className={styles.queueDescription}>
              {copy.queueIntro.description}
            </p>
          </div>
          <NexusWorkspaceNotice>{copy.queueIntro.notice}</NexusWorkspaceNotice>
        </div>

        <NexusWorkspaceTabs
          activeId={source}
          label={copy.tabs.ariaLabel}
          onActiveChange={(value) => {
            setSource(value as AuditReviewSource | "all");
            setCurrentPage(1);
          }}
          panelId="audit-source-panel"
          tabs={sourceTabs}
        />

        <NexusWorkspaceToolbar id="audit-source-panel" role="tabpanel">
          <NexusWorkspaceSearch
            label={copy.filters.searchLabel}
            name="audit-review-search"
            onValueChange={(value) => {
              setQuery(value);
              setCurrentPage(1);
            }}
            placeholder={copy.filters.searchPlaceholder}
            value={query}
          />
          {[
            { config: statusConfig, value: status },
            { config: categoryConfig, value: category },
            { config: periodConfig, value: period },
            { config: sortConfig, value: sort },
          ].map(({ config, value }) => (
            <NexusWorkspaceSelect
              config={config}
              isOpen={openFilterId === config.id}
              key={config.id}
              name={`audit-review-${config.id}`}
              onOpenChange={(isOpen) =>
                setOpenFilterId(isOpen ? config.id : null)
              }
              onValueChange={(nextValue) => {
                if (config.id === "status")
                  setStatus(nextValue as AuditReviewStatus | "all");
                else if (config.id === "category")
                  setCategory(nextValue as AuditReviewCategory | "all");
                else if (config.id === "period") setPeriod(nextValue);
                else setSort(nextValue);
                setCurrentPage(1);
              }}
              placement="top-on-narrow"
              value={value}
            />
          ))}
        </NexusWorkspaceToolbar>

        {queue.state === "error" ? null : (
          <div aria-live="polite" className={styles.resultMeta}>
            <p className={styles.resultMetaCopy}>
              {isQueueLoading
                ? copy.resultMeta.loading
                : query !== deferredQuery
                  ? copy.resultMeta.updating
                  : fill(copy.resultMeta.foundCount, {
                      count: filtered.length.toLocaleString(intl),
                    })}
            </p>
            {hasActiveFilters ? (
              <button onClick={resetFilters} type="button">
                {copy.resultMeta.resetFilters}
              </button>
            ) : null}
          </div>
        )}

        {selectedDetail?.state === "error" ? (
          <NexusWorkspaceState
            actions={
              <>
                <NexusWorkspaceButton
                  onClick={() => openId && ensureDetails([openId])}
                  type="button"
                >
                  {copy.detailError.retryButton}
                </NexusWorkspaceButton>
                <NexusWorkspaceButton
                  onClick={() => setChosenId(null)}
                  type="button"
                >
                  {copy.detailError.closeButton}
                </NexusWorkspaceButton>
              </>
            }
            description={
              selectedDetail.errorMessage ?? copy.detailError.fallback
            }
            eyebrow={copy.detailError.eyebrow}
            title={copy.detailError.title}
            tone="danger"
          />
        ) : null}

        <NexusWorkspaceTableSection
          guidance={copy.table.guidance}
          summary={
            queue.state === "error"
              ? undefined
              : fill(copy.table.summary, {
                  count: filtered.length.toLocaleString(intl),
                  source:
                    sourceTabs.find((tab) => tab.id === source)?.label ??
                    copy.tabs.allSources,
                })
          }
          title={copy.table.title}
          titleId="audit-review-queue-table-title"
        >
          <NexusWorkspaceRecordTable
            caption={copy.table.caption}
            columns={columns}
            empty={
              hasActiveFilters ? (
                <NexusWorkspaceEmptyState
                  description={copy.table.emptyFilteredDescription}
                  locale={locale}
                  onResetFilters={resetFilters}
                  title={copy.table.emptyFilteredTitle}
                />
              ) : (
                <NexusWorkspaceEmptyState
                  description={copy.table.emptyDescription}
                  locale={locale}
                  title={copy.table.emptyTitle}
                />
              )
            }
            error={
              queue.state === "error" ? (
                <NexusWorkspaceLoadError
                  description={
                    queue.errorMessage ?? copy.table.loadErrorFallback
                  }
                  locale={locale}
                  onRetry={queue.retry}
                  title={copy.table.loadErrorTitle}
                />
              ) : undefined
            }
            isLoading={isQueueLoading || query !== deferredQuery}
            locale={locale}
            pagination={
              <NexusTablePagination
                currentPage={safePage}
                itemCount={filtered.length}
                navigationLabel={copy.pagination.navigationLabel}
                nextPageLabel={copy.pagination.nextPage}
                onPageChange={setCurrentPage}
                onPageSizeChange={(value) => {
                  setPageSizeValue(value);
                  setCurrentPage(1);
                }}
                pageLabel={copy.pagination.pageLabel}
                pageSizeConfig={pageSizeConfig}
                pageSizeValue={pageSizeValue}
                previousPageLabel={copy.pagination.previousPage}
                rangePrefix={copy.pagination.rangePrefix}
                totalUnit={copy.pagination.totalUnit}
              />
            }
            rows={rows}
          />
        </NexusWorkspaceTableSection>
      </section>

      {selected && selectedState && selectedDetail?.state === "ready" ? (
        <NexusAuditReviewDrawer
          capabilities={serverReviewCapabilities(
            reviewSession.capabilities,
            selectedState,
          )}
          key={`${selected.id}-${selectedState.status}-${selectedState.version}-${selectedState.decision?.kind ?? "open"}`}
          matching={{
            errorMessage: selectedComparison?.errorMessage,
            onRetry: () => loadComparison(selected.id, true),
            state: selectedComparison?.state ?? "loading",
          }}
          onClose={() => setChosenId(null)}
          onDecide={(kind, note, fieldIds, targetRecordId, kpiResolution) =>
            decide(
              selected,
              kind,
              note,
              fieldIds,
              targetRecordId,
              kpiResolution,
            )
          }
          onResubmit={(values, evidenceNote) =>
            resubmit(selected, values, evidenceNote)
          }
          record={selected}
          state={selectedState}
        />
      ) : null}
    </NexusWorkspacePage>
  );
}
