"use client";

import type { ReactNode } from "react";
import { NexusWorkspaceButton } from "@/components/workspace/workspace-elements";
import { NexusWorkspaceLoading } from "@/components/workspace/workspace-loading";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { useNexusOfficialRecords } from "@/features/official-records/official-records-hooks";

/**
 * Holds Monitoring until the official records from the server are read, so achievement figures
 * never flash zero before the data exists.
 */
export function NexusMonitoringRecordsGate({
  children,
}: {
  children: ReactNode;
}) {
  const { errorMessage, retry, state } = useNexusOfficialRecords();

  if (state === "loading") {
    return <NexusWorkspaceLoading label="Memuat rekam resmi…" />;
  }
  if (state === "error") {
    return (
      <NexusWorkspacePage
        description="Capaian indikator KM dihitung dari rekam resmi CoE BHT."
        descriptionId="monitoring-unavailable-description"
        title="Monitoring KM"
        titleId="monitoring-unavailable-title"
      >
        <NexusWorkspaceState
          actions={
            <NexusWorkspaceButton onClick={retry} type="button">
              Coba lagi
            </NexusWorkspaceButton>
          }
          description={errorMessage ?? "Rekam resmi belum dapat dimuat."}
          eyebrow="Gagal memuat"
          title="Monitoring KM belum dapat dihitung"
          tone="danger"
        />
      </NexusWorkspacePage>
    );
  }
  return children;
}
