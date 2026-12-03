"use client";

import {
  type NexusSelectConfig,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import { useNexusWorkspaceProceed } from "@/components/workspace/workspace-unsaved-changes";
import { useNexusClusterScope } from "@/features/cluster-scope/cluster-scope";
import { clusterScopeText } from "@/features/cluster-scope/cluster-scope-text";
import { NexusMemberContext } from "@/features/members/member-context";
import { useLocale } from "@/i18n/use-locale";

const ALL_CLUSTERS = "all";

function ClusterIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <circle cx="12" cy="7.5" r="2.75" />
      <circle cx="6" cy="16" r="2.75" />
      <circle cx="18" cy="16" r="2.75" />
      <path d="m10.6 9.9-3.2 3.7M13.4 9.9l3.2 3.7M8.75 16h6.5" />
    </svg>
  );
}

/**
 * Cluster choice in the page filter row. Only shown to accounts that see all clusters; cluster
 * heads are limited by the server to their own cluster.
 */
export function NexusClusterSelect({
  isOpen,
  onOpenChange,
  placement = "top-on-narrow",
}: {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  placement?: "bottom" | "top" | "top-on-narrow";
}) {
  const text = clusterScopeText(useLocale());
  const cluster = useNexusClusterScope();
  const proceed = useNexusWorkspaceProceed();
  if (!cluster.canChoose) return null;

  const config: NexusSelectConfig = {
    defaultValue: ALL_CLUSTERS,
    id: "cluster",
    label: text.filterKlaster,
    options: [
      { label: text.semuaKlaster, value: ALL_CLUSTERS },
      ...cluster.divisions.map((division) => ({
        label: division.name,
        value: division.publicId,
      })),
    ],
  };

  return (
    <NexusWorkspaceSelect
      config={config}
      isOpen={isOpen}
      leadingIcon={<ClusterIcon />}
      name="cluster-filter"
      onOpenChange={onOpenChange}
      onValueChange={(value) =>
        proceed(() =>
          cluster.selectDivision(value === ALL_CLUSTERS ? undefined : value),
        )
      }
      placement={placement}
      value={cluster.divisionPublicId ?? ALL_CLUSTERS}
    />
  );
}

/**
 * Scope note for cluster heads: lists and figures only hold records involving the head or the
 * cluster's members.
 */
export function NexusClusterScopeNotice({
  description,
}: {
  description?: string;
}) {
  const text = clusterScopeText(useLocale());
  const { scope } = useNexusClusterScope();

  if (scope?.kind === "division") {
    return (
      <NexusMemberContext
        description={description ?? text.daftarDanAngkaDiHalaman}
        icon={<ClusterIcon />}
        label={text.cakupanKlasterAnda}
        memberName={scope.division.name}
      />
    );
  }
  if (scope?.kind === "none") {
    return (
      <NexusMemberContext
        description={text.akunIniBelumTerhubungKe}
        icon={<ClusterIcon />}
        label={text.klasterBelumTerhubung}
        memberName={text.belumAdaRekamDalamCakupan}
      />
    );
  }
  return null;
}
