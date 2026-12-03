"use client";

import { useRouter } from "next/navigation";

import {
  createContext,
  Fragment,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";
import { NEXUS_CLUSTER_COOKIE } from "@/components/nexus-cluster-scope/nexus-cluster-cookie";
import type { NexusDataScope, NexusDivision } from "@/lib/api-divisions";

type NexusClusterScopeValue = {
  activeDivision?: NexusDivision;
  /** Cluster sent to the server; empty means all records in scope. */
  divisionPublicId?: string;
  divisions: readonly NexusDivision[];
  directoryUnavailable: boolean;
  /** The user may choose a cluster (scope of all clusters). */
  canChoose: boolean;
  /** Key that changes whenever the scope or the cluster choice changes. */
  scopeKey: string;
  scope: NexusDataScope | null;
  selectDivision: (publicId: string | undefined) => void;
};

const fallbackValue: NexusClusterScopeValue = {
  canChoose: false,
  divisions: [],
  directoryUnavailable: false,
  scope: null,
  scopeKey: "unknown",
  selectDivision: () => undefined,
};

const NexusClusterScopeContext =
  createContext<NexusClusterScopeValue>(fallbackValue);

function rememberDivision(publicId: string | undefined) {
  try {
    // biome-ignore lint/suspicious/noDocumentCookie: filter choice for server renders, no Cookie Store API
    document.cookie = publicId
      ? `${NEXUS_CLUSTER_COOKIE}=${encodeURIComponent(publicId)}; path=/; SameSite=Lax`
      : `${NEXUS_CLUSTER_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
  } catch {
    /* The choice stays valid while the page is open, even if the cookie is refused. */
  }
}

/**
 * Cluster scope of the signed-in account. Cluster heads are always limited by the server to their
 * cluster; other roles may choose one cluster, which applies in all tabs until changed.
 */
export function NexusClusterScopeProvider({
  children,
  divisions,
  directoryUnavailable = false,
  initialDivisionPublicId,
  scope,
}: {
  children: ReactNode;
  divisions: readonly NexusDivision[];
  directoryUnavailable?: boolean;
  initialDivisionPublicId?: string;
  scope: NexusDataScope | null;
}) {
  const router = useRouter();
  const canChoose = scope?.kind === "all" && divisions.length > 0;
  const [selected, setSelected] = useState(() =>
    canChoose &&
    divisions.some((division) => division.publicId === initialDivisionPublicId)
      ? initialDivisionPublicId
      : undefined,
  );

  const selectDivision = useCallback(
    (publicId: string | undefined) => {
      const next = divisions.some((division) => division.publicId === publicId)
        ? publicId
        : undefined;
      setSelected(next);
      rememberDivision(next);
      router.refresh();
    },
    [divisions, router],
  );

  const value = useMemo<NexusClusterScopeValue>(() => {
    const divisionPublicId = canChoose ? selected : undefined;
    const activeDivision =
      scope?.kind === "division"
        ? scope.division
        : divisions.find((division) => division.publicId === divisionPublicId);
    return {
      activeDivision,
      canChoose,
      divisionPublicId,
      divisions,
      directoryUnavailable,
      scope,
      scopeKey: `${scope?.kind ?? "unknown"}:${activeDivision?.publicId ?? "all"}`,
      selectDivision,
    };
  }, [
    canChoose,
    directoryUnavailable,
    divisions,
    scope,
    selectDivision,
    selected,
  ]);

  return (
    <NexusClusterScopeContext.Provider value={value}>
      <Fragment key={value.scopeKey}>{children}</Fragment>
    </NexusClusterScopeContext.Provider>
  );
}

export function useNexusClusterScope() {
  return useContext(NexusClusterScopeContext);
}
