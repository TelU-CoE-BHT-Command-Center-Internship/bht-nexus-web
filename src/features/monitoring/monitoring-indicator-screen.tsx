"use client";

import type { ComponentProps } from "react";
import { useMemo, useState } from "react";
import type { NexusMonitoringCapabilities } from "@/components/shell/workspace-access";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import {
  dashboardExportErrorMessage,
  downloadDashboardExport,
} from "@/lib/api-dashboard-export";
import { useNexusClusterScope } from "@/shared/cluster-scope/cluster-scope";
import { monitoringRealizationMode } from "@/shared/content/monitoring-workbook";
import type { NexusKmIndicatorId } from "@/shared/content/nexus-km-indicators";
import {
  nexusIndicatorEvaluation,
  nexusIndicatorHref,
} from "@/shared/official-records/monitoring-evaluation";
import { applyMonitoringCorrection } from "./monitoring-correction";
import { useNexusMonitoringData } from "./monitoring-data";
import { NexusMonitoringHeaderActions } from "./monitoring-header-actions";
import { NexusMonitoringIndicator } from "./monitoring-indicator";
import { MonitoringManualValueCard } from "./monitoring-manual-value-card";
import {
  NEXUS_DEFAULT_MONITORING_PERIOD_ID,
  nexusMonitoringPeriodHref,
} from "./monitoring-period";
import { NexusMonitoringRecordsGate } from "./monitoring-records-gate";
import { NexusMonitoringTargetDrawer } from "./monitoring-target-drawer";
import { NexusMonitoringToast } from "./monitoring-toast";
import { monitoringUiText } from "./monitoring-ui-text";
import { buildIndicatorView } from "./monitoring-view";

/**
 * Detail of one KM indicator computed from the official records of the current session and the
 * latest target version of the selected period. The target and records can be edited on this page
 * without leaving it.
 */
function NexusMonitoringIndicatorScreenContent({
  capabilities,
  indicatorId,
  requestedPeriodId = NEXUS_DEFAULT_MONITORING_PERIOD_ID,
}: {
  capabilities: NexusMonitoringCapabilities;
  indicatorId: NexusKmIndicatorId;
  requestedPeriodId?: string;
}) {
  const locale = useLocale();
  const ui = monitoringUiText(locale);
  const { activeDivision, divisionPublicId } = useNexusClusterScope();
  const [exportError, setExportError] = useState("");
  const [periodId, setPeriodId] = useState(requestedPeriodId);
  const [targetDrawerOpen, setTargetDrawerOpen] = useState(false);
  const [notice, setNotice] = useState<{ id: number; message: string } | null>(
    null,
  );
  const { input, isKnownPeriod, period, periodOptions, refresh } =
    useNexusMonitoringData(periodId);
  const view = useMemo(
    () => buildIndicatorView(indicatorId, input, locale),
    [indicatorId, input, locale],
  );
  const evaluation = nexusIndicatorEvaluation(indicatorId);

  const selectPeriod = (nextPeriod: string) => {
    setPeriodId(nextPeriod);
    setNotice(null);
    window.history.replaceState(
      window.history.state,
      "",
      nexusMonitoringPeriodHref(
        nexusIndicatorHref(indicatorId, locale),
        nextPeriod,
      ),
    );
  };

  if (!view || !evaluation) return null;

  return (
    <NexusWorkspacePage
      clusterScope
      actions={
        <NexusMonitoringHeaderActions
          onDownload={
            capabilities.canExport && isKnownPeriod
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
          manageLabel={ui.indicatorScreen.manageTargets}
          onManageTargets={
            capabilities.canManageTargets && isKnownPeriod
              ? () => setTargetDrawerOpen(true)
              : undefined
          }
          onPeriodChange={selectPeriod}
          period={period}
          periodOptions={periodOptions}
        />
      }
      description={view.definition}
      descriptionId="monitoring-indicator-description"
      meta={fill(ui.indicatorScreen.meta, { year: period.year })}
      title={`${view.id} · ${view.label}`}
      titleId="monitoring-indicator-title"
    >
      {exportError ? (
        <NexusWorkspaceNotice tone="danger">{exportError}</NexusWorkspaceNotice>
      ) : null}
      {notice ? (
        <NexusMonitoringToast
          key={notice.id}
          message={notice.message}
          onDismiss={() => setNotice(null)}
        />
      ) : null}

      {isKnownPeriod ? (
        <NexusMonitoringIndicator
          canCorrectRecords={capabilities.canCorrectRecords}
          key={view.id}
          onCorrect={async (record, correction) => {
            try {
              await applyMonitoringCorrection(
                record,
                correction.values,
                correction.reason,
              );
            } catch (error) {
              return apiErrorMessage(
                error,
                ui.errors.saveCorrectionFallback,
                locale,
              );
            }
            const unlinked =
              correction.values.kmIds !== undefined &&
              !correction.values.kmIds.includes(view.id);
            try {
              await refresh();
              if (unlinked) {
                setNotice({
                  id: Date.now(),
                  message: fill(ui.indicatorScreen.correctionUnlinkedNotice, {
                    id: view.id,
                  }),
                });
              }
            } catch {
              setNotice({
                id: Date.now(),
                message: ui.indicatorScreen.correctionRefreshErrorNotice,
              });
            }
            return undefined;
          }}
          periodLabel={period.label}
          view={view}
        />
      ) : (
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
          description={fill(ui.unregisteredPeriod.indicatorDescription, {
            period: periodId,
          })}
          eyebrow={ui.unregisteredPeriod.eyebrow}
          title={fill(ui.unregisteredPeriod.title, { period: periodId })}
        />
      )}

      {/* A manual value has no cluster on the server: it always applies to the whole centre. */}
      {isKnownPeriod &&
      !activeDivision &&
      capabilities.canManageTargets &&
      monitoringRealizationMode(indicatorId) === "manual" ? (
        <MonitoringManualValueCard
          indicatorId={indicatorId}
          onSaved={(message) => {
            void refresh();
            setNotice({ id: Date.now(), message });
          }}
          year={Number(period.year)}
        />
      ) : null}

      {targetDrawerOpen ? (
        <NexusMonitoringTargetDrawer
          focusIndicatorId={indicatorId}
          onClose={() => setTargetDrawerOpen(false)}
          onPeriodAdded={selectPeriod}
          onSaved={(message) => {
            setTargetDrawerOpen(false);
            setNotice({ id: Date.now(), message });
          }}
          periodId={periodId}
        />
      ) : null}
    </NexusWorkspacePage>
  );
}

export function NexusMonitoringIndicatorScreen(
  props: ComponentProps<typeof NexusMonitoringIndicatorScreenContent>,
) {
  return (
    <NexusMonitoringRecordsGate>
      <NexusMonitoringIndicatorScreenContent {...props} />
    </NexusMonitoringRecordsGate>
  );
}
