"use client";

import { MONITORING_DOMAIN_DRAG_THRESHOLD_PX } from "@configs/limits";
import type { ComponentProps } from "react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { NexusMonitoringCapabilities } from "@/components/shell/workspace-access";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { useNexusClusterScope } from "@/features/cluster-scope/cluster-scope";
import styles from "@/features/monitoring/monitoring.module.css";
import { NexusMonitoringCategoryProgress } from "@/features/monitoring/monitoring-category-progress";
import { useNexusMonitoringData } from "@/features/monitoring/monitoring-data";
import { NexusMonitoringDomainOverview } from "@/features/monitoring/monitoring-domain-overview";
import {
  NEXUS_ALL_DOMAINS,
  type NexusMonitoringDomain,
  type NexusMonitoringDomainId,
  nexusMonitoringDomains,
} from "@/features/monitoring/monitoring-domains";
import {
  monitoringHref,
  nexusCategoryIsMonitored,
  nexusDomainHref,
} from "@/features/monitoring/monitoring-evaluation";
import { NexusMonitoringHeaderActions } from "@/features/monitoring/monitoring-header-actions";
import { getNexusMonitoringLandingData } from "@/features/monitoring/monitoring-landing-data";
import {
  NEXUS_DEFAULT_MONITORING_PERIOD_ID,
  nexusMonitoringPeriodHref,
} from "@/features/monitoring/monitoring-period";
import { NexusMonitoringRecentUpdates } from "@/features/monitoring/monitoring-recent-updates";
import { NexusMonitoringRecordsGate } from "@/features/monitoring/monitoring-records-gate";
import { NexusMonitoringSummaryAnalytics } from "@/features/monitoring/monitoring-summary-analytics";
import { NexusMonitoringTargetDrawer } from "@/features/monitoring/monitoring-target-drawer";
import { NexusMonitoringToast } from "@/features/monitoring/monitoring-toast";
import {
  MonitoringIcon,
  MonitoringMetricCard,
} from "@/features/monitoring/monitoring-ui";
import { monitoringUiText } from "@/features/monitoring/monitoring-ui-text";
import { NexusMonitoringUnderConstruction } from "@/features/monitoring/monitoring-under-construction";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import {
  dashboardExportErrorMessage,
  downloadDashboardExport,
} from "@/lib/api-dashboard-export";

/**
 * Keeps the address in line with the period and domain being viewed without reloading, so a copied
 * link opens the same context.
 */
function replaceMonitoringUrl(
  domain: NexusMonitoringDomainId,
  domains: readonly NexusMonitoringDomain[],
  periodId: string,
  locale: Locale,
) {
  const category = domains.find((item) => item.id === domain)?.category;
  const path =
    domain === NEXUS_ALL_DOMAINS || !category
      ? monitoringHref(locale)
      : nexusDomainHref(category, locale);
  window.history.replaceState(
    window.history.state,
    "",
    nexusMonitoringPeriodHref(path, periodId),
  );
}

/**
 * Domain switching uses the same keyboard contract as workspace tabs: arrows move the choice, Home
 * and End jump to the ends.
 */
function adjacentDomainIndex(
  event: KeyboardEvent<HTMLButtonElement>,
  currentIndex: number,
  total: number,
) {
  if (event.key === "Home") return 0;
  if (event.key === "End") return total - 1;
  if (event.key === "ArrowRight" || event.key === "ArrowDown") {
    return (currentIndex + 1) % total;
  }
  if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
    return (currentIndex - 1 + total) % total;
  }
  return null;
}

const DOMAIN_PANEL_ID = "monitoring-domain-panel";

/**
 * Drag control of the domain row. The row has no scroll bar, so scrolling is built into the card:
 * it can be dragged with the mouse, the wheel scrolls horizontally, and edge shadows show more
 * domains in that direction. Touch and keyboard use browser defaults.
 */
function useDomainScroller() {
  const rowRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    armed: boolean;
    moved: boolean;
    startLeft: number;
    startX: number;
  }>({ armed: false, moved: false, startLeft: 0, startX: 0 });
  const [edges, setEdges] = useState({ atEnd: true, atStart: true });
  const [isDragging, setIsDragging] = useState(false);

  const syncEdges = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const maxScroll = row.scrollWidth - row.clientWidth;
    setEdges({
      atEnd: maxScroll <= 1 || row.scrollLeft >= maxScroll - 1,
      atStart: row.scrollLeft <= 1,
    });
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;

    /*
     * The wheel is only redirected while the row can still scroll that way; at the end the page
     * scrolls normally, so a cursor over the row never locks the page.
     */
    const scrollSideways = (event: WheelEvent) => {
      if (event.deltaX !== 0 || event.shiftKey) return;
      const maxScroll = row.scrollWidth - row.clientWidth;
      if (maxScroll <= 1) return;

      const next = row.scrollLeft + event.deltaY;
      if (next <= 0 || next >= maxScroll) {
        const reachedEdge =
          (event.deltaY < 0 && row.scrollLeft <= 0) ||
          (event.deltaY > 0 && row.scrollLeft >= maxScroll);
        if (reachedEdge) return;
      }

      event.preventDefault();
      row.scrollLeft = next;
    };

    syncEdges();
    row.addEventListener("scroll", syncEdges, { passive: true });
    row.addEventListener("wheel", scrollSideways, { passive: false });
    const observer = new ResizeObserver(syncEdges);
    observer.observe(row);
    return () => {
      row.removeEventListener("scroll", syncEdges);
      row.removeEventListener("wheel", scrollSideways);
      observer.disconnect();
    };
  }, [syncEdges]);

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    const row = rowRef.current;
    /*
     * The drag marker is always cleared first. A leftover marker from an earlier interaction would
     * swallow the next click and the domain would never be selected.
     */
    dragRef.current = {
      armed: false,
      moved: false,
      startLeft: row?.scrollLeft ?? 0,
      startX: event.clientX,
    };

    if (!row || event.pointerType !== "mouse" || event.button !== 0) return;
    if (row.scrollWidth - row.clientWidth <= 1) return;
    dragRef.current.armed = true;
  };

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    const row = rowRef.current;
    if (!row || !dragRef.current.armed) return;

    const distance = event.clientX - dragRef.current.startX;
    if (!dragRef.current.moved) {
      if (Math.abs(distance) <= MONITORING_DOMAIN_DRAG_THRESHOLD_PX) return;
      /*
       * The pointer is only captured after the cursor really moved. Capturing it on press moves the
       * click event from the chip to the row, so a plain click would never select a domain.
       */
      dragRef.current.moved = true;
      setIsDragging(true);
      row.setPointerCapture(event.pointerId);
    }

    row.scrollLeft = dragRef.current.startLeft - distance;
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    const row = rowRef.current;
    dragRef.current.armed = false;
    if (!row) return;
    if (row.hasPointerCapture(event.pointerId)) {
      row.releasePointerCapture(event.pointerId);
    }
    setIsDragging(false);
  };

  /** A drag must not select the domain that happens to be under the cursor. */
  const suppressClickAfterDrag = (event: MouseEvent<HTMLDivElement>) => {
    if (!dragRef.current.moved) return;
    dragRef.current.moved = false;
    event.preventDefault();
    event.stopPropagation();
  };

  return {
    edges,
    isDragging,
    rowHandlers: {
      onClickCapture: suppressClickAfterDrag,
      onPointerCancel: endDrag,
      onPointerDown: startDrag,
      onPointerMove: moveDrag,
      onPointerUp: endDrag,
    },
    rowRef,
  };
}

function NexusMonitoringLandingContent({
  capabilities,
  initialDomain = NEXUS_ALL_DOMAINS,
  requestedPeriodId = NEXUS_DEFAULT_MONITORING_PERIOD_ID,
}: {
  capabilities: NexusMonitoringCapabilities;
  /** Domain active when the page opens; domain addresses enter here. */
  initialDomain?: NexusMonitoringDomainId;
  /** Period from the `?periode=` address; empty means the default period. */
  requestedPeriodId?: string;
}) {
  const locale = useLocale();
  const ui = monitoringUiText(locale);
  const { divisionPublicId } = useNexusClusterScope();
  const [periodId, setPeriodId] = useState(requestedPeriodId);
  const [domainId, setDomainId] =
    useState<NexusMonitoringDomainId>(initialDomain);
  const [targetDrawerOpen, setTargetDrawerOpen] = useState(false);
  const [notice, setNotice] = useState<{ id: number; message: string } | null>(
    null,
  );
  const [exportError, setExportError] = useState("");
  const { edges, isDragging, rowHandlers, rowRef } = useDomainScroller();
  const { input, isKnownPeriod, period, periodOptions } =
    useNexusMonitoringData(periodId);
  const { categories, domainViews, indicatorProgress, targetSummary, updates } =
    useMemo(
      () => getNexusMonitoringLandingData(input, locale),
      [input, locale],
    );

  const domains = useMemo(
    () => nexusMonitoringDomains(categories, locale),
    [categories, locale],
  );
  const selectDomain = (nextDomain: NexusMonitoringDomainId) => {
    setDomainId(nextDomain);
    replaceMonitoringUrl(nextDomain, domains, periodId, locale);
  };
  const selectPeriod = (nextPeriod: string) => {
    setPeriodId(nextPeriod);
    setNotice(null);
    replaceMonitoringUrl(domainId, domains, nextPeriod, locale);
  };
  const activeDomain =
    domains.find((domain) => domain.id === domainId) ?? domains[0];
  const activeDomainView = activeDomain.category
    ? domainViews[activeDomain.category]
    : undefined;
  const summary = useMemo(
    () =>
      categories.reduce(
        (totals, category) => {
          totals.connectedIndicators += category.connectedIndicators;
          totals.connectedRecords += category.records;
          totals.domainsWithSources += category.records > 0 ? 1 : 0;
          totals.indicators += category.indicators;
          return totals;
        },
        {
          connectedIndicators: 0,
          connectedRecords: 0,
          domainsWithSources: 0,
          indicators: 0,
        },
      ),
    [categories],
  );
  const connectedShare = summary.indicators
    ? `${new Intl.NumberFormat(INTL_LOCALE[locale], {
        maximumFractionDigits: 1,
        minimumFractionDigits: 1,
      }).format((summary.connectedIndicators / summary.indicators) * 100)}%`
    : "0%";
  const activeDomainIndex = domains.findIndex(
    (domain) => domain.id === activeDomain.id,
  );
  const sourceHouseCount = new Set(updates.map((update) => update.sourceId))
    .size;

  return (
    <NexusWorkspacePage
      clusterScope
      actions={
        <NexusMonitoringHeaderActions
          manageLabel={ui.landing.manageTargets}
          onDownload={
            isKnownPeriod && capabilities.canExport
              ? async (format) => {
                  setExportError("");
                  try {
                    await downloadDashboardExport(
                      Number(period.year),
                      divisionPublicId,
                      format,
                      locale,
                    );
                  } catch (error) {
                    setExportError(dashboardExportErrorMessage(error, locale));
                  }
                }
              : undefined
          }
          onManageTargets={
            capabilities.canManageTargets
              ? () => setTargetDrawerOpen(true)
              : undefined
          }
          onPeriodChange={selectPeriod}
          period={period}
          periodOptions={periodOptions}
        />
      }
      description={
        activeDomain.id === NEXUS_ALL_DOMAINS
          ? ui.landing.descriptionAll
          : fill(ui.landing.descriptionDomain, { domain: activeDomain.label })
      }
      descriptionId="monitoring-summary-description"
      title={ui.landing.title}
      titleId="monitoring-summary-title"
    >
      {exportError ? (
        <div className={styles.pageNotice}>
          <NexusWorkspaceNotice tone="danger">
            {exportError}
          </NexusWorkspaceNotice>
        </div>
      ) : null}
      <div
        className={styles.domainBar}
        data-at-end={edges.atEnd}
        data-at-start={edges.atStart}
      >
        <div
          aria-label={ui.landing.domainPickerAria}
          className={styles.domainRow}
          data-dragging={isDragging}
          ref={rowRef}
          role="tablist"
          {...rowHandlers}
        >
          {domains.map((domain, index) => {
            const isActive = domain.id === activeDomain.id;
            return (
              <button
                aria-controls={DOMAIN_PANEL_ID}
                aria-selected={isActive}
                className={styles.domainChip}
                data-active={isActive}
                id={`monitoring-domain-tab-${index}`}
                key={domain.id}
                onClick={() => selectDomain(domain.id)}
                onKeyDown={(event) => {
                  const nextIndex = adjacentDomainIndex(
                    event,
                    index,
                    domains.length,
                  );
                  if (nextIndex === null) return;
                  event.preventDefault();
                  const nextDomain = domains[nextIndex];
                  if (!nextDomain) return;
                  selectDomain(nextDomain.id);
                  event.currentTarget.parentElement
                    ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                    [nextIndex]?.focus();
                }}
                role="tab"
                style={{ "--domain-accent": domain.accent } as CSSProperties}
                tabIndex={isActive ? 0 : -1}
                type="button"
              >
                <span aria-hidden="true" className={styles.domainIcon}>
                  <MonitoringIcon name={domain.icon} />
                </span>
                <span className={styles.domainCopy}>
                  <strong>{domain.label}</strong>
                  <span>{domain.meta}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {notice ? (
        <NexusMonitoringToast
          key={notice.id}
          message={notice.message}
          onDismiss={() => setNotice(null)}
        />
      ) : null}

      {isKnownPeriod ? null : (
        <NexusWorkspaceState
          actions={
            <NexusWorkspaceButton
              onClick={() => selectPeriod(NEXUS_DEFAULT_MONITORING_PERIOD_ID)}
              type="button"
            >
              {fill(ui.unregisteredPeriod.openButton, {
                period: NEXUS_DEFAULT_MONITORING_PERIOD_ID,
              })}
            </NexusWorkspaceButton>
          }
          description={
            capabilities.canManageTargets
              ? fill(ui.unregisteredPeriod.landingDescriptionManager, {
                  period: periodId,
                })
              : fill(ui.unregisteredPeriod.landingDescriptionViewer, {
                  period: periodId,
                })
          }
          eyebrow={ui.unregisteredPeriod.eyebrow}
          title={fill(ui.unregisteredPeriod.title, { period: periodId })}
        />
      )}

      <section
        hidden={!isKnownPeriod}
        aria-labelledby={`monitoring-domain-tab-${Math.max(activeDomainIndex, 0)}`}
        aria-live="polite"
        className={styles.domainPanel}
        id={DOMAIN_PANEL_ID}
        role="tabpanel"
      >
        {activeDomain.id === NEXUS_ALL_DOMAINS ? (
          <>
            <div className={styles.summaryMetricGrid}>
              <MonitoringMetricCard
                detail={fill(ui.landing.metrics.indicatorsDetail, {
                  count: categories.length,
                  period: period.label,
                })}
                icon="chart"
                label={ui.landing.metrics.indicatorsLabel}
                tone="blue"
                unit={ui.common.indicatorUnit}
                value={summary.indicators}
                variant="summary"
              />
              <MonitoringMetricCard
                detail={fill(ui.landing.metrics.connectedDetail, {
                  share: connectedShare,
                })}
                icon="database"
                label={ui.landing.metrics.connectedLabel}
                tone="green"
                unit={fill(ui.common.ofCount, { count: summary.indicators })}
                value={summary.connectedIndicators}
                variant="summary"
              />
              <MonitoringMetricCard
                detail={fill(ui.landing.metrics.domainsWithSourcesDetail, {
                  count: categories.length - summary.domainsWithSources,
                })}
                icon="globe"
                label={ui.landing.metrics.domainsWithSourcesLabel}
                tone="gold"
                unit={fill(ui.common.ofCount, { count: categories.length })}
                value={summary.domainsWithSources}
                variant="summary"
              />
              <MonitoringMetricCard
                detail={fill(ui.landing.metrics.recordsDetail, {
                  count: sourceHouseCount,
                  period: period.label,
                })}
                icon="document"
                label={ui.landing.metrics.recordsLabel}
                tone="violet"
                unit={ui.common.recordUnit}
                value={updates.length}
                variant="summary"
              />
            </div>
            <NexusMonitoringSummaryAnalytics
              domains={domains}
              targetSummary={targetSummary}
            />
            <NexusMonitoringCategoryProgress
              domains={domains}
              indicators={indicatorProgress}
            />
            <NexusMonitoringRecentUpdates updates={updates} />
          </>
        ) : activeDomain.category &&
          nexusCategoryIsMonitored(activeDomain.category) &&
          activeDomainView ? (
          <NexusMonitoringDomainOverview
            periodLabel={period.label}
            updates={updates}
            view={activeDomainView}
          />
        ) : (
          <NexusMonitoringUnderConstruction
            domain={activeDomain}
            onBack={() => selectDomain(NEXUS_ALL_DOMAINS)}
            periodLabel={period.label}
          />
        )}
      </section>

      {targetDrawerOpen ? (
        <NexusMonitoringTargetDrawer
          onClose={() => setTargetDrawerOpen(false)}
          onPeriodAdded={selectPeriod}
          onSaved={(message) => {
            setTargetDrawerOpen(false);
            setNotice({ id: Date.now(), message });
          }}
          periodId={
            isKnownPeriod ? periodId : NEXUS_DEFAULT_MONITORING_PERIOD_ID
          }
          suggestedYear={
            !isKnownPeriod && Number.isInteger(Number(periodId))
              ? Number(periodId)
              : undefined
          }
        />
      ) : null}
    </NexusWorkspacePage>
  );
}

export function NexusMonitoringLanding(
  props: ComponentProps<typeof NexusMonitoringLandingContent>,
) {
  return (
    <NexusMonitoringRecordsGate>
      <NexusMonitoringLandingContent {...props} />
    </NexusMonitoringRecordsGate>
  );
}
