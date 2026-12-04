"use client";

import type { ReactNode } from "react";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import { NexusWorkspaceLoading } from "@/components/workspace/workspace-loading";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { monitoringUiText } from "@/features/monitoring/monitoring-ui-text";
import { useNexusOfficialRecords } from "@/features/official-records/official-records-hooks";
import { useLocale } from "@/i18n/use-locale";

/**
 * Holds Monitoring until the official records from the server are read, so achievement figures
 * never flash zero before the data exists.
 */
export function NexusMonitoringRecordsGate({
  children,
}: {
  children: ReactNode;
}) {
  const ui = monitoringUiText(useLocale());
  const { errorMessage, retry, state } = useNexusOfficialRecords();

  if (state === "loading") {
    return <NexusWorkspaceLoading label={ui.recordsGate.loading} />;
  }
  if (state === "error") {
    return (
      <NexusWorkspacePage
        description={ui.recordsGate.unavailablePageDescription}
        descriptionId="monitoring-unavailable-description"
        title={ui.common.monitoringTitle}
        titleId="monitoring-unavailable-title"
      >
        <NexusWorkspaceState
          actions={
            <NexusWorkspaceButton onClick={retry} type="button">
              {ui.common.retry}
            </NexusWorkspaceButton>
          }
          description={errorMessage ?? ui.recordsGate.loadErrorFallback}
          eyebrow={ui.recordsGate.loadErrorEyebrow}
          title={ui.recordsGate.loadErrorTitle}
          tone="danger"
        />
      </NexusWorkspacePage>
    );
  }
  return children;
}
