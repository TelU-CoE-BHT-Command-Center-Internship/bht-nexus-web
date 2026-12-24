"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocale } from "@/i18n/use-locale";
import { type NexusServerKpiIndicator, readKpiIndicators } from "@/lib/api-kpi";
import { useNexusClusterScope } from "@/shared/cluster-scope/cluster-scope";
import type { NexusKmIndicatorId } from "@/shared/content/nexus-km-indicators";
import { useNexusOfficialRecords } from "@/shared/official-records/official-records-hooks";
import type { NexusMonitoringInput } from "./monitoring-measurement";
import {
  NEXUS_DEFAULT_MONITORING_PERIOD_ID,
  type NexusMonitoringPeriod,
  nexusMonitoringPeriodFromRecord,
  nexusMonitoringPeriodOptions,
} from "./monitoring-period";
import { useNexusMonitoringSession } from "./monitoring-session";
import { nexusMonitoringRecordsFrom } from "./monitoring-sources";
import { nexusTargetLookup } from "./monitoring-targets";

export type NexusMonitoringData = {
  /** Failure message for loading official records from the server. */
  errorMessage?: string;
  input: NexusMonitoringInput;
  /** `false` when the period in the address is not registered. */
  isKnownPeriod: boolean;
  /** Loading state of official records; figures are only meaningful after `ready`. */
  loadState: "error" | "loading" | "ready";
  period: NexusMonitoringPeriod;
  periodOptions: readonly NexusMonitoringPeriod[];
  /** Reads official records and server indicators again, e.g. after a correction or manual realization update. */
  refresh: () => Promise<void>;
  retry: () => void;
};

/**
 * Monitoring measurement input for one period: official records, server-computed KPI realizations,
 * and period targets. All Monitoring pages read this hook so figures share one source of truth.
 */
export function useNexusMonitoringData(
  requestedPeriodId: string = NEXUS_DEFAULT_MONITORING_PERIOD_ID,
): NexusMonitoringData {
  const locale = useLocale();
  const official = useNexusOfficialRecords();
  const targetsSession = useNexusMonitoringSession();
  const { divisionPublicId } = useNexusClusterScope();
  const { periods, targetVersions } = targetsSession;
  const activeYear = Number(requestedPeriodId);
  // Kept with the year and cluster they belong to, so another choice never shows these values.
  const serverScope = `${activeYear}:${divisionPublicId ?? "all"}`;
  const [server, setServer] = useState<{
    indicators: ReadonlyMap<NexusKmIndicatorId, NexusServerKpiIndicator>;
    scope: string;
  }>();
  const serverIndicators =
    server?.scope === serverScope ? server.indicators : undefined;
  const requestSeq = useRef(0);

  const loadServerIndicators = useCallback(async () => {
    if (!Number.isInteger(activeYear) || activeYear <= 0) return;
    const seq = ++requestSeq.current;
    try {
      const response = await readKpiIndicators(activeYear, divisionPublicId);
      if (seq !== requestSeq.current) return;
      setServer({
        indicators: new Map(
          response.indicators.map((item) => [
            item.code as NexusKmIndicatorId,
            item,
          ]),
        ),
        scope: serverScope,
      });
    } catch {
      /* Official record counts still load independently when server aggregate lookup fails. */
    }
  }, [activeYear, divisionPublicId, serverScope]);

  useEffect(() => {
    void loadServerIndicators();
  }, [loadServerIndicators]);

  const records = useMemo(
    () => nexusMonitoringRecordsFrom(official.records, locale),
    [official.records, locale],
  );
  const periodOptions = useMemo(
    () => nexusMonitoringPeriodOptions(periods, locale),
    [periods, locale],
  );
  const knownPeriod = periods.find((item) => item.id === requestedPeriodId);
  const period = knownPeriod
    ? nexusMonitoringPeriodFromRecord(knownPeriod, locale)
    : nexusMonitoringPeriodFromRecord(
        {
          id: requestedPeriodId,
          year: Number(requestedPeriodId) || 0,
        },
        locale,
      );
  const targets = useMemo(
    () => nexusTargetLookup(targetVersions, requestedPeriodId, locale),
    [requestedPeriodId, targetVersions, locale],
  );
  const input = useMemo(
    () => ({ period: requestedPeriodId, records, serverIndicators, targets }),
    [records, requestedPeriodId, serverIndicators, targets],
  );

  const refresh = useCallback(async () => {
    await Promise.all([official.refresh(), loadServerIndicators()]);
  }, [official, loadServerIndicators]);

  return {
    errorMessage: targetsSession.errorMessage ?? official.errorMessage,
    input,
    isKnownPeriod: Boolean(knownPeriod),
    loadState:
      official.state === "error" || targetsSession.state === "error"
        ? "error"
        : official.state === "loading" || targetsSession.state === "loading"
          ? "loading"
          : "ready",
    period,
    periodOptions,
    refresh,
    retry: () => {
      official.retry();
      targetsSession.retry();
      void loadServerIndicators();
    },
  };
}
