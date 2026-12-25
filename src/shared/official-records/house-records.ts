"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorKind, apiErrorMessage } from "@/lib/api-client";
import {
  type AcademicDetail,
  type AcademicSummary,
  type ContractProposalDetail,
  type ContractProposalSummary,
  getHouseRecord,
  type IntellectualPropertyDetail,
  type IntellectualPropertySummary,
  listAllHouseRecords,
  type OfficialHouse,
} from "@/lib/api-house-records";
import { useLoadEffect } from "@/lib/use-load-effect";
import { useNexusClusterScope } from "@/shared/cluster-scope/cluster-scope";

export type NexusLoadState = "error" | "loading" | "ready";

type HouseRecordShapes = {
  academics: { detail: AcademicDetail; summary: AcademicSummary };
  "contracts-proposals": {
    detail: ContractProposalDetail;
    summary: ContractProposalSummary;
  };
  "intellectual-properties": {
    detail: IntellectualPropertyDetail;
    summary: IntellectualPropertySummary;
  };
};

/**
 * Catalogue of one data home from the server. Read when the page opens and whenever its member
 * filter changes; the server applies the member filter.
 */
export function useNexusHouseCatalog<House extends OfficialHouse, View>(
  house: House,
  toView: (summary: HouseRecordShapes[House]["summary"]) => View,
  errorFallback: string,
  memberPublicId?: string,
) {
  const locale = useLocale();
  const { divisionPublicId } = useNexusClusterScope();
  const [records, setRecords] = useState<View[]>([]);
  const [state, setState] = useState<NexusLoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const [loadedAt, setLoadedAt] = useState<Date>();
  const latestRequest = useRef(0);

  const load = useCallback(() => {
    const request = ++latestRequest.current;
    setState("loading");
    listAllHouseRecords(house, { divisionPublicId, memberPublicId })
      .then((summaries) => {
        if (request !== latestRequest.current) return;
        setRecords(summaries.map(toView));
        setLoadedAt(new Date());
        setState("ready");
      })
      .catch((error: unknown) => {
        if (request !== latestRequest.current) return;
        setErrorMessage(apiErrorMessage(error, errorFallback, locale));
        setState("error");
      });
  }, [divisionPublicId, errorFallback, house, locale, memberPublicId, toView]);

  useLoadEffect(load);

  return { errorMessage, loadedAt, records, retry: load, state };
}

/** Detail of one record with the people involved. */
export function useNexusHouseDetail<House extends OfficialHouse, View>(
  house: House,
  publicId: string | null,
  toView: (detail: HouseRecordShapes[House]["detail"]) => View,
  errorFallback: string,
) {
  const locale = useLocale();
  const cache = useRef(new Map<string, View>());
  const latestRequest = useRef(0);
  const [detail, setDetail] = useState<{
    errorMessage?: string;
    notFound?: boolean;
    record?: View;
    state: NexusLoadState | "idle";
  }>({ state: "idle" });

  const load = useCallback(
    (id: string | null) => {
      const request = ++latestRequest.current;
      if (!id) {
        setDetail({ state: "idle" });
        return;
      }
      const cached = cache.current.get(id);
      if (cached) {
        setDetail({ record: cached, state: "ready" });
        return;
      }
      setDetail({ state: "loading" });
      getHouseRecord(house, id)
        .then((record) => {
          if (request !== latestRequest.current) return;
          const view = toView(record);
          cache.current.set(id, view);
          setDetail({ record: view, state: "ready" });
        })
        .catch((error: unknown) => {
          if (request !== latestRequest.current) return;
          setDetail({
            errorMessage: apiErrorMessage(error, errorFallback, locale),
            notFound: apiErrorKind(error) === "not-found",
            state: "error",
          });
        });
    },
    [errorFallback, house, locale, toView],
  );

  useEffect(() => {
    load(publicId);
    return () => {
      latestRequest.current += 1;
    };
  }, [load, publicId]);

  const retry = useCallback(() => load(publicId), [load, publicId]);

  return { ...detail, retry };
}
