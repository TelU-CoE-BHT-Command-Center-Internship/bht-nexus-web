"use client";

import { OFFICIAL_RECORDS_CACHE_TTL_MS } from "@configs/limits";
import { useCallback, useRef, useState } from "react";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { listAllActivities } from "@/lib/api-activities";
import { apiErrorMessage } from "@/lib/api-client";
import { listAllHouseRecords } from "@/lib/api-house-records";
import { listAllPublications } from "@/lib/api-publications";
import { useLoadEffect } from "@/lib/use-load-effect";
import { useNexusClusterScope } from "@/shared/cluster-scope/cluster-scope";
import { nexusAcademicFromServer } from "@/shared/official-records/academic-server";
import { nexusActivityFromServer } from "@/shared/official-records/activity-server";
import { nexusContractProposalFromServer } from "@/shared/official-records/contract-proposals-server";
import { nexusIntellectualPropertyFromServer } from "@/shared/official-records/intellectual-property-server";
import type { NexusOfficialRecordSet } from "@/shared/official-records/official-records";
import { officialRecordsText } from "@/shared/official-records/official-records-text";
import { nexusPublicationFromServer } from "@/shared/official-records/publication-server";
import { belongsToActivityHouse } from "@/shared/official-records/record-metadata";
import { useNexusReviewSession } from "@/shared/review-session/review-session";

let cached:
  | { at: number; key: string; records: NexusOfficialRecordSet }
  | undefined;
const inFlight = new Map<string, Promise<NexusOfficialRecordSet>>();

async function loadOfficialRecords(
  key: string,
  locale: Locale,
  divisionPublicId?: string,
  fresh = false,
): Promise<NexusOfficialRecordSet> {
  if (
    !fresh &&
    cached?.key === key &&
    Date.now() - cached.at < OFFICIAL_RECORDS_CACHE_TTL_MS
  )
    return cached.records;
  const existing = !fresh ? inFlight.get(key) : undefined;
  if (existing) return existing;

  const task = (async () => {
    const [publications, activities, properties, contracts, academics] =
      await Promise.all([
        listAllPublications({ divisionPublicId }),
        listAllActivities({ divisionPublicId }),
        listAllHouseRecords("intellectual-properties", { divisionPublicId }),
        listAllHouseRecords("contracts-proposals", { divisionPublicId }),
        listAllHouseRecords("academics", { divisionPublicId }),
      ]);
    const records: NexusOfficialRecordSet = {
      academic: academics.map((record) =>
        nexusAcademicFromServer(locale, record),
      ),
      activities: activities
        .filter((record) => !belongsToActivityHouse(record.metadata ?? {}))
        .map((record) => nexusActivityFromServer(locale, record)),
      contracts: contracts.map((record) =>
        nexusContractProposalFromServer(locale, record),
      ),
      intellectualProperty: properties.map((record) =>
        nexusIntellectualPropertyFromServer(locale, record),
      ),
      publications: publications.map((record) =>
        nexusPublicationFromServer(locale, record),
      ),
    };
    cached = { at: Date.now(), key, records };
    return records;
  })().finally(() => {
    inFlight.delete(key);
  });

  if (!fresh) inFlight.set(key, task);
  return task;
}

const emptyRecords: NexusOfficialRecordSet = {
  academic: [],
  activities: [],
  contracts: [],
  intellectualProperty: [],
  publications: [],
};

/**
 * Official records of all five data homes from the server. Monitoring reads this hook so its
 * achievement figures come from the same records as the Official Data page.
 */
export function useNexusOfficialRecords() {
  const locale = useLocale();
  const text = officialRecordsText(locale);
  const { divisionPublicId, scopeKey } = useNexusClusterScope();
  const { actor } = useNexusReviewSession();
  const cacheKey = `${actor.id}:${scopeKey}:${locale}`;
  const [base, setBase] = useState<NexusOfficialRecordSet>(() =>
    cached?.key === cacheKey ? cached.records : emptyRecords,
  );
  const [state, setState] = useState<"error" | "loading" | "ready">(
    cached?.key === cacheKey ? "ready" : "loading",
  );
  const [errorMessage, setErrorMessage] = useState<string>();
  const latestRequest = useRef(0);

  const load = useCallback(() => {
    const request = ++latestRequest.current;
    setState("loading");
    loadOfficialRecords(cacheKey, locale, divisionPublicId)
      .then((records) => {
        if (request !== latestRequest.current) return;
        setBase(records);
        setState("ready");
      })
      .catch((error: unknown) => {
        if (request !== latestRequest.current) return;
        setErrorMessage(apiErrorMessage(error, text.loadError, locale));
        setState("error");
      });
  }, [cacheKey, divisionPublicId, locale, text]);

  useLoadEffect(load);

  /**
   * Re-reads official records from the server without showing a loading state, e.g. after a direct
   * correction. The old records stay visible if it fails.
   */
  const refresh = useCallback(async () => {
    const request = ++latestRequest.current;
    const records = await loadOfficialRecords(
      cacheKey,
      locale,
      divisionPublicId,
      true,
    );
    if (request !== latestRequest.current) return;
    setBase(records);
    setState("ready");
  }, [cacheKey, divisionPublicId, locale]);

  return { errorMessage, records: base, refresh, retry: load, state };
}
