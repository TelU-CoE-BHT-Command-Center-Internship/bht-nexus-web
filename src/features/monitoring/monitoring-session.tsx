"use client";
import type { NexusKmIndicatorId } from "@data/content/nexus-km-indicators";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNexusClusterScope } from "@/features/cluster-scope/cluster-scope";
import { monitoringDrawersText } from "@/features/monitoring/monitoring-drawers-text";
import type {
  NexusIndicatorTargetVersion,
  NexusMonitoringPeriodRecord,
} from "@/features/monitoring/monitoring-targets";
import { nexusCurrentTargetVersion } from "@/features/monitoring/monitoring-targets";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import {
  createKpiPeriod,
  type NexusTargetState,
  readKpiTargets,
  saveKpiTargets,
} from "@/lib/api-kpi-targets";
import { useLoadEffect } from "@/lib/use-load-effect";
export type NexusTargetChange = {
  indicatorId: NexusKmIndicatorId;
  literal: string | null;
  value: number | null;
};
type NexusMonitoringSessionValue = {
  addPeriod: (input: {
    copyFromPeriodId?: string;
    reason: string;
    year: number;
  }) => Promise<NexusMonitoringPeriodRecord>;
  periods: readonly NexusMonitoringPeriodRecord[];
  saveTargets: (input: {
    changes: readonly NexusTargetChange[];
    periodId: string;
    reason: string;
  }) => Promise<number>;
  targetVersions: readonly NexusIndicatorTargetVersion[];
  state: "error" | "loading" | "ready";
  errorMessage?: string;
  retry: () => void;
};
const NexusMonitoringSessionContext =
  createContext<NexusMonitoringSessionValue | null>(null);
export function NexusMonitoringSessionProvider({
  children,
  canReadTargets,
}: {
  children: ReactNode;
  canReadTargets: boolean;
}) {
  const { session: text } = monitoringDrawersText(useLocale());
  const { divisionPublicId } = useNexusClusterScope();
  const [data, setData] = useState<NexusTargetState>({
    periods: [],
    targetVersions: [],
  });
  const [state, setState] = useState<"error" | "loading" | "ready">(
    canReadTargets ? "loading" : "ready",
  );
  const [errorMessage, setErrorMessage] = useState<string>();
  const latestRequest = useRef(0);
  const load = useCallback(() => {
    if (!canReadTargets) return;
    const request = ++latestRequest.current;
    setState("loading");
    setErrorMessage(undefined);
    readKpiTargets(divisionPublicId)
      .then((result) => {
        if (request !== latestRequest.current) return;
        setData(result);
        setState("ready");
      })
      .catch((error: unknown) => {
        if (request !== latestRequest.current) return;
        setErrorMessage(apiErrorMessage(error, text.loadError));
        setState("error");
      });
  }, [canReadTargets, divisionPublicId, text.loadError]);
  useLoadEffect(load);
  const saveTargets = useCallback<NexusMonitoringSessionValue["saveTargets"]>(
    async ({ changes, periodId, reason }) => {
      const response = await saveKpiTargets({
        year: Number(periodId),
        divisionPublicId,
        reason,
        changes: changes.map((change) => ({
          code: change.indicatorId,
          value: change.value,
          literal: change.literal,
          expectedVersion:
            nexusCurrentTargetVersion(
              data.targetVersions,
              periodId,
              change.indicatorId,
            )?.version ?? 0,
        })),
      });
      ++latestRequest.current;
      setData(response);
      setState("ready");
      setErrorMessage(undefined);
      return response.changedCount;
    },
    [data.targetVersions, divisionPublicId],
  );
  const addPeriod = useCallback<NexusMonitoringSessionValue["addPeriod"]>(
    async ({ copyFromPeriodId, reason, year }) => {
      const response = await createKpiPeriod({
        year,
        divisionPublicId,
        reason,
        ...(copyFromPeriodId ? { copyFromYear: Number(copyFromPeriodId) } : {}),
      });
      const period = response.periods.find((item) => item.year === year);
      if (!period) throw new Error(text.missingPeriodError);
      ++latestRequest.current;
      setData(response);
      setState("ready");
      setErrorMessage(undefined);
      return period;
    },
    [divisionPublicId, text.missingPeriodError],
  );
  const value = useMemo(
    () => ({
      addPeriod,
      periods: data.periods,
      saveTargets,
      targetVersions: data.targetVersions,
      state,
      errorMessage,
      retry: load,
    }),
    [addPeriod, data, saveTargets, state, errorMessage, load],
  );
  return (
    <NexusMonitoringSessionContext.Provider value={value}>
      {children}
    </NexusMonitoringSessionContext.Provider>
  );
}
export function useNexusMonitoringSession() {
  const session = useContext(NexusMonitoringSessionContext);
  if (!session)
    throw new Error(
      "useNexusMonitoringSession must be used inside NexusMonitoringSessionProvider",
    );
  return session;
}
