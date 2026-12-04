"use client";

import { useRef, useState } from "react";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import {
  type NexusSelectConfig,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import styles from "@/features/monitoring/monitoring.module.css";
import type { NexusMonitoringPeriod } from "@/features/monitoring/monitoring-period";
import { monitoringUiText } from "@/features/monitoring/monitoring-ui-text";
import { useLocale } from "@/i18n/use-locale";
import type { DashboardExportFormat } from "@/lib/api-dashboard-export";

function CalendarIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <rect height="15.5" rx="2.2" width="17" x="3.5" y="5" />
      <path d="M8 3.5v3.6M16 3.5v3.6M3.5 10.4h17" />
    </svg>
  );
}

function TargetIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <path d="M12 12h.01" />
    </svg>
  );
}

function DownloadIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M12 4v11m0 0 4.5-4.5M12 15l-4.5-4.5M5 19.5h14" />
    </svg>
  );
}

function periodSelectOption(option: NexusMonitoringPeriod) {
  return {
    description: option.rangeLabel,
    label: option.label,
    value: option.id,
  };
}

/**
 * Top-right actions of KM Monitoring: period picker, target management and report download. They
 * sit together so managers need not change page to adjust the target of the period being viewed.
 */
export function NexusMonitoringHeaderActions({
  manageLabel,
  onDownload,
  onManageTargets,
  onPeriodChange,
  period,
  periodOptions,
}: {
  manageLabel: string;
  /** Not set when the period is not registered, so nothing is downloaded. */
  onDownload?: (format: DashboardExportFormat) => Promise<void>;
  /** Not set when the account may not manage targets. */
  onManageTargets?: () => void;
  onPeriodChange: (periodId: string) => void;
  period: NexusMonitoringPeriod;
  periodOptions: readonly NexusMonitoringPeriod[];
}) {
  const ui = monitoringUiText(useLocale());
  const [isOpen, setIsOpen] = useState(false);
  const [isFormatOpen, setIsFormatOpen] = useState(false);
  const [format, setFormat] = useState<DashboardExportFormat>("xlsx");
  const [isDownloading, setIsDownloading] = useState(false);
  const downloadingRef = useRef(false);
  const download = async () => {
    if (!onDownload || downloadingRef.current) return;
    downloadingRef.current = true;
    setIsDownloading(true);
    try {
      await onDownload(format);
    } finally {
      downloadingRef.current = false;
      setIsDownloading(false);
    }
  };
  const options = periodOptions.some((option) => option.id === period.id)
    ? periodOptions
    : [period, ...periodOptions];
  const config: NexusSelectConfig = {
    defaultValue: period.id,
    id: "period",
    label: ui.headerActions.periodSelectLabel,
    options: [
      periodSelectOption(options[0] ?? period),
      ...options.slice(1).map(periodSelectOption),
    ],
  };

  return (
    <div className={styles.headerActions}>
      <div className={styles.summaryPeriod}>
        <NexusWorkspaceSelect
          config={config}
          isOpen={isOpen}
          leadingIcon={<CalendarIcon />}
          name="monitoring-period"
          onOpenChange={setIsOpen}
          onValueChange={onPeriodChange}
          value={period.id}
        />
      </div>
      {onManageTargets ? (
        <NexusWorkspaceButton onClick={onManageTargets} type="button">
          <TargetIcon />
          {manageLabel}
        </NexusWorkspaceButton>
      ) : null}
      {onDownload ? (
        <fieldset
          aria-label={ui.headerActions.downloadGroupAria}
          className={styles.exportActions}
          disabled={isDownloading}
        >
          <NexusWorkspaceSelect
            config={{
              defaultValue: "xlsx",
              id: "export-format",
              label: ui.headerActions.formatLabel,
              options: [
                {
                  label: ui.headerActions.xlsxLabel,
                  description: ui.headerActions.xlsxDescription,
                  value: "xlsx",
                },
                {
                  label: ui.headerActions.csvLabel,
                  description: ui.headerActions.csvDescription,
                  value: "csv",
                },
              ],
            }}
            isOpen={isFormatOpen}
            name="monitoring-export-format"
            onOpenChange={setIsFormatOpen}
            onValueChange={(value) =>
              setFormat(value === "csv" ? "csv" : "xlsx")
            }
            value={format}
          />
          <NexusWorkspaceButton
            aria-busy={isDownloading}
            title={ui.headerActions.downloadTitle}
            onClick={() => void download()}
            type="button"
          >
            <DownloadIcon />
            {isDownloading
              ? ui.headerActions.downloading
              : format === "xlsx"
                ? ui.headerActions.downloadXlsx
                : ui.headerActions.downloadCsv}
          </NexusWorkspaceButton>
        </fieldset>
      ) : null}
    </div>
  );
}
