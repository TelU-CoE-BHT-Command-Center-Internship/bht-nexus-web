"use client";

import { useMemo } from "react";
import type { NexusMonitoringInput } from "@/features/monitoring/monitoring-measurement";
import {
  NEXUS_DEFAULT_MONITORING_PERIOD_ID,
  type NexusMonitoringPeriod,
  nexusMonitoringPeriodFromRecord,
  nexusMonitoringPeriodOptions,
} from "@/features/monitoring/monitoring-period";
import { useNexusMonitoringSession } from "@/features/monitoring/monitoring-session";
import { nexusMonitoringRecordsFrom } from "@/features/monitoring/monitoring-sources";
import { nexusTargetLookup } from "@/features/monitoring/monitoring-targets";
import { useNexusOfficialRecords } from "@/features/official-records/official-records-hooks";
import { useLocale } from "@/i18n/use-locale";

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
  /** Reads official records again without a loading state, for example after a correction. */
  refresh: () => Promise<void>;
  retry: () => void;
};

/**
 * Monitoring measurement input for one period: official records from the server, the latest target
 * version of the period and the list of registered periods. All Monitoring pages read this hook so
 * figures are always the same.
 */
export function useNexusMonitoringData(
  requestedPeriodId: string = NEXUS_DEFAULT_MONITORING_PERIOD_ID,
): NexusMonitoringData {
  const locale = useLocale();
  const official = useNexusOfficialRecords();
  const targetsSession = useNexusMonitoringSession();
  const { periods, targetVersions } = targetsSession;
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
    () => ({ period: requestedPeriodId, records, targets }),
    [records, requestedPeriodId, targets],
  );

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
    refresh: official.refresh,
    retry: () => {
      official.retry();
      targetsSession.retry();
    },
  };
}
