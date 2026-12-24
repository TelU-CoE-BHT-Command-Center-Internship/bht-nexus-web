"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatAuditTimestamp } from "@/components/workspace/workspace-format";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import {
  type ActivityDetail,
  type ActivitySummary,
  getActivity,
  listAllActivities,
} from "@/lib/api-activities";
import { apiErrorKind, apiErrorMessage } from "@/lib/api-client";
import { getMember } from "@/lib/api-members";
import { useLoadEffect } from "@/lib/use-load-effect";
import { useNexusClusterScope } from "@/shared/cluster-scope/cluster-scope";
import { nexusKmIndicators } from "@/shared/content/nexus-km-indicators";
import type {
  ActivityCompletionFieldKey,
  ActivityGroup,
  ActivityKind,
  NexusActivityView,
} from "@/shared/official-records/activities-content";
import { activitiesText } from "@/shared/official-records/activities-text";
import {
  belongsToActivityHouse,
  metadataText,
} from "@/shared/official-records/record-metadata";

/**
 * Translates server activities to the Activities & Community Service page. The type follows the KM
 * indicator on the record, else the server activity type.
 */

const kindByIndicator: Record<string, ActivityKind> = {
  "KM-9": "invited_speaker",
  "KM-10": "international_visit",
  "KM-20": "business_unit",
  "KM-21": "community_development",
  "KM-22": "conference_management",
  "KM-23": "non_research_contract",
  "KM-24": "community_services",
  "KM-25": "proposal_drtpm",
  "KM-26": "proposal_sdgs",
  "KM-27": "journal_management",
};

const groupByKind: Record<ActivityKind, ActivityGroup> = {
  community_services: "community_service",
  business_unit: "business",
  other: "research_network",
  non_research_contract: "community_service",
  international_visit: "research_network",
  invited_speaker: "research_network",
  community_development: "community_service",
  journal_management: "community_service",
  conference_management: "community_service",
  proposal_drtpm: "community_service",
  proposal_sdgs: "community_service",
};

function formatDate(locale: Locale, value: string) {
  const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
    year: "numeric",
  }).format(date);
}

function periodLabel(locale: Locale, summary: ActivitySummary) {
  const start = formatDate(locale, summary.periodStart);
  return summary.periodEnd
    ? `${start} – ${formatDate(locale, summary.periodEnd)}`
    : fill(activitiesText(locale).startsOn, { start });
}

function funding(locale: Locale, amount: number | null | undefined) {
  if (amount === null || amount === undefined) return undefined;
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    currency: "IDR",
    maximumFractionDigits: 0,
    style: "currency",
  }).format(amount);
}

export function nexusActivityFromServer(
  locale: Locale,
  summary: ActivitySummary,
  detail?: ActivityDetail,
  memberNames: readonly string[] = [],
): NexusActivityView {
  const metadata = summary.metadata ?? {};
  const text = activitiesText(locale);
  const meta = (key: string) => metadataText(metadata, key);
  const evidenceUrl = meta("evidenceUrl");
  const team =
    meta("team") ??
    (memberNames.length > 0 ? memberNames.join("; ") : undefined);
  const teamLeader = team?.split(";")[0]?.trim();
  const kmLinks = (summary.kmIndicators ?? []).flatMap((id) => {
    const indicator = nexusKmIndicators.find((item) => item.id === id);
    return indicator ? [{ indicator, note: "" }] : [];
  });
  const firstIndicator = kmLinks[0]?.indicator.id;
  const kind: ActivityKind =
    (firstIndicator ? kindByIndicator[firstIndicator] : undefined) ??
    (summary.type === "community_service" ? "community_services" : "other");
  const missingFields: ActivityCompletionFieldKey[] = [
    ...(summary.title.trim() === "" ? (["title"] as const) : []),
    ...(evidenceUrl ? [] : (["evidenceUrl"] as const)),
  ];

  return {
    evaluationPeriod: String(new Date(summary.periodStart).getUTCFullYear()),
    eventDate: (meta("eventDate") ?? summary.periodStart).slice(0, 10),
    evidenceNote: evidenceUrl
      ? text.dokumenSumberDapatDibukaMelalui
      : text.sumberBelumMencatatTautanAtau,
    evidenceStatus: evidenceUrl ? "public" : "unrecorded",
    evidenceUrl,
    funding: funding(locale, summary.amount),
    group: groupByKind[kind],
    id: summary.publicId,
    issn: meta("issn"),
    journalVolume: meta("journalVolume"),
    kind,
    kmLinks,
    location: meta("location"),
    missingFields,
    organization: meta("organization") ?? meta("institution"),
    ownerUnit: "",
    periodLabel: periodLabel(locale, summary),
    primaryParty:
      meta("primaryParty") ?? meta("speakerName") ?? teamLeader ?? "",
    provenance: [],
    publicId: summary.publicId,
    reportedQuarter: summary.reportedQuarter ?? undefined,
    publicationFrequency: meta("publicationFrequency"),
    quality: missingFields.length > 0 ? "incomplete" : "complete",
    recordStatus: summary.status,
    recordedAt: formatAuditTimestamp(summary.createdAt, locale),
    referenceNumber: meta("referenceNumber"),
    relatedMemberIds: (detail?.participants ?? []).flatMap((participant) =>
      participant.memberPublicId ? [participant.memberPublicId] : [],
    ),
    role: meta("role"),
    scheme: meta("scheme"),
    submittedOn: meta("submissionDate")?.slice(0, 10),
    targetGroup: meta("targetGroup"),
    team,
    title: summary.title,
    updatedAt: formatAuditTimestamp(
      summary.updatedAt ?? summary.createdAt,
      locale,
    ),
  };
}

export type NexusLoadState = "error" | "loading" | "ready";

/** Names of members linked as participants; empty when the account may not read members. */
async function participantNames(activity: ActivityDetail) {
  const results = await Promise.allSettled(
    activity.participants.flatMap((participant) =>
      participant.memberPublicId ? [getMember(participant.memberPublicId)] : [],
    ),
  );
  return results.flatMap((result) =>
    result.status === "fulfilled" ? [result.value.name] : [],
  );
}

export function useNexusActivityCatalog() {
  const locale = useLocale();
  const text = activitiesText(locale);
  const { divisionPublicId } = useNexusClusterScope();
  const [records, setRecords] = useState<NexusActivityView[]>([]);
  const [state, setState] = useState<NexusLoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const [loadedAt, setLoadedAt] = useState<Date>();
  const latestRequest = useRef(0);

  const load = useCallback(() => {
    const request = ++latestRequest.current;
    setState("loading");
    listAllActivities({ divisionPublicId })
      .then((activities) => {
        if (request !== latestRequest.current) return;
        setRecords(
          activities
            .filter(
              (activity) => !belongsToActivityHouse(activity.metadata ?? {}),
            )
            .map((activity) => nexusActivityFromServer(locale, activity)),
        );
        setLoadedAt(new Date());
        setState("ready");
      })
      .catch((error: unknown) => {
        if (request !== latestRequest.current) return;
        setErrorMessage(
          apiErrorMessage(error, text.kegiatanResmiBelumDapatDimuat, locale),
        );
        setState("error");
      });
  }, [divisionPublicId, locale, text]);

  useLoadEffect(load);

  return { errorMessage, loadedAt, records, retry: load, state };
}

/** Detail of one activity, kept while the page is open. */
export function useNexusActivityDetail(publicId: string | null) {
  const locale = useLocale();
  const text = activitiesText(locale);
  const cache = useRef(new Map<string, NexusActivityView>());
  const latestRequest = useRef(0);
  const [detail, setDetail] = useState<{
    errorMessage?: string;
    notFound?: boolean;
    record?: NexusActivityView;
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
      getActivity(id)
        .then(async (activity) => {
          const names = await participantNames(activity);
          if (request !== latestRequest.current) return;
          const record = nexusActivityFromServer(
            locale,
            activity,
            activity,
            names,
          );
          cache.current.set(id, record);
          setDetail({ record, state: "ready" });
        })
        .catch((error: unknown) => {
          if (request !== latestRequest.current) return;
          setDetail({
            errorMessage: apiErrorMessage(
              error,
              text.rincianKegiatanBelumDapatDimuat,
              locale,
            ),
            notFound: apiErrorKind(error) === "not-found",
            state: "error",
          });
        });
    },
    [locale, text],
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
