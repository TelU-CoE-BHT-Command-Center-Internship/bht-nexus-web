"use client";

import type { NexusKmIndicatorId } from "@data/content/nexus-km-indicators";
import type { ComponentProps } from "react";
import { useMemo, useState } from "react";
import type { NexusMonitoringCapabilities } from "@/components/shell/workspace-access";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { useNexusClusterScope } from "@/features/cluster-scope/cluster-scope";
import { applyMonitoringCorrection } from "@/features/monitoring/monitoring-correction";
import { useNexusMonitoringData } from "@/features/monitoring/monitoring-data";
import {
  nexusIndicatorEvaluation,
  nexusIndicatorHref,
} from "@/features/monitoring/monitoring-evaluation";
import { NexusMonitoringHeaderActions } from "@/features/monitoring/monitoring-header-actions";
import { NexusMonitoringIndicator } from "@/features/monitoring/monitoring-indicator";
import {
  NEXUS_DEFAULT_MONITORING_PERIOD_ID,
  nexusMonitoringPeriodHref,
} from "@/features/monitoring/monitoring-period";
import { NexusMonitoringRecordsGate } from "@/features/monitoring/monitoring-records-gate";
import { NexusMonitoringTargetDrawer } from "@/features/monitoring/monitoring-target-drawer";
import { NexusMonitoringToast } from "@/features/monitoring/monitoring-toast";
import { buildIndicatorView } from "@/features/monitoring/monitoring-view";
import { apiErrorMessage } from "@/lib/api-client";
import {
  dashboardExportErrorMessage,
  downloadDashboardExport,
} from "@/lib/api-dashboard-export";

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
  const { divisionPublicId } = useNexusClusterScope();
  const [exportError, setExportError] = useState("");
  const [periodId, setPeriodId] = useState(requestedPeriodId);
  const [targetDrawerOpen, setTargetDrawerOpen] = useState(false);
  const [notice, setNotice] = useState<{ id: number; message: string } | null>(
    null,
  );
  const { input, isKnownPeriod, period, periodOptions, refresh } =
    useNexusMonitoringData(periodId);
  const view = useMemo(
    () => buildIndicatorView(indicatorId, input),
    [indicatorId, input],
  );
  const evaluation = nexusIndicatorEvaluation(indicatorId);

  const selectPeriod = (nextPeriod: string) => {
    setPeriodId(nextPeriod);
    setNotice(null);
    window.history.replaceState(
      window.history.state,
      "",
      nexusMonitoringPeriodHref(nexusIndicatorHref(indicatorId), nextPeriod),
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
                    );
                  } catch (error) {
                    setExportError(dashboardExportErrorMessage(error));
                  }
                }
              : undefined
          }
          manageLabel="Ubah target"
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
      meta={`Periode evaluasi ${period.year}`}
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
                "Koreksi belum dapat disimpan. Coba lagi beberapa saat lagi.",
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
                  message: `Koreksi tersimpan. Rekam tersebut tidak lagi tertaut ke ${view.id}, sehingga tidak tampil di daftar ini.`,
                });
              }
            } catch {
              setNotice({
                id: Date.now(),
                message:
                  "Koreksi tersimpan pada rekam resmi, tetapi angka indikator belum dapat dimuat ulang. Muat ulang halaman untuk melihat angka terbaru.",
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
              Buka periode {NEXUS_DEFAULT_MONITORING_PERIOD_ID}
            </NexusWorkspaceButton>
          }
          description={`Periode ${periodId} belum didaftarkan pada Monitoring KM. Pilih periode yang sudah terdaftar, atau tambahkan periodenya melalui Kelola target pada Ringkasan.`}
          eyebrow="Periode belum terdaftar"
          title={`Periode ${periodId} belum tersedia`}
        />
      )}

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
