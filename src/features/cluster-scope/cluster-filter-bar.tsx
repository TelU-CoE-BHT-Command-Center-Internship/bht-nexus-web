"use client";

import { useState } from "react";
import { NexusWorkspaceLoadError } from "@/components/workspace/workspace-elements";
import { useNexusWorkspaceProceed } from "@/components/workspace/workspace-unsaved-changes";
import {
  NexusClusterScopeNotice,
  NexusClusterSelect,
} from "@/features/cluster-scope/cluster-filter";
import styles from "@/features/cluster-scope/cluster-filter-bar.module.css";
import { useNexusClusterScope } from "@/features/cluster-scope/cluster-scope";

export function NexusClusterFilterBar({
  compact = false,
  description,
}: {
  compact?: boolean;
  description?: string;
}) {
  const cluster = useNexusClusterScope();
  const proceed = useNexusWorkspaceProceed();
  const [isOpen, setIsOpen] = useState(false);

  if (cluster.directoryUnavailable) {
    return (
      <NexusWorkspaceLoadError
        locale="id"
        title="Daftar klaster belum dapat dimuat"
        description="Muat ulang halaman untuk mencoba kembali memilih klaster."
        onRetry={() => proceed(() => window.location.reload())}
      />
    );
  }
  if (
    !cluster.canChoose &&
    cluster.scope?.kind !== "division" &&
    cluster.scope?.kind !== "none"
  )
    return null;

  return (
    <div className={styles.bar} data-compact={compact || undefined}>
      <NexusClusterScopeNotice description={description} />
      {cluster.canChoose ? (
        <div className={styles.select}>
          <NexusClusterSelect
            isOpen={isOpen}
            onOpenChange={setIsOpen}
            placement="bottom"
          />
        </div>
      ) : null}
    </div>
  );
}
