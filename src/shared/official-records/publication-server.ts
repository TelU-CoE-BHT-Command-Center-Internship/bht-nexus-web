"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  formatAuditTimestamp,
  personInitials,
} from "@/components/workspace/workspace-format";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorKind, apiErrorMessage } from "@/lib/api-client";
import { getMember } from "@/lib/api-members";
import {
  getPublication,
  listAllPublications,
  type PublicationDetail,
  type PublicationSummary,
  type WorkType,
} from "@/lib/api-publications";
import { useLoadEffect } from "@/lib/use-load-effect";
import { useNexusClusterScope } from "@/shared/cluster-scope/cluster-scope";
import { nexusKmIndicators } from "@/shared/content/nexus-km-indicators";
import { divideEmptyFields } from "@/shared/metadata-completion/metadata-completion-model";
import { officialRecordsText } from "@/shared/official-records/official-records-text";
import type {
  NexusPublicationView,
  PublicationCompletionFieldKey,
} from "@/shared/official-records/publications-content";
import { publicationsText } from "@/shared/official-records/publications-text";
import { provenanceOf } from "@/shared/official-records/record-trail";

/**
 * The only translator from server publications to the Publications page shape. Fields the server
 * has not answered (review decision, evaluation period, citation provider) are left
 * empty, never invented.
 */

const publicationTypes: Record<WorkType, NexusPublicationView["type"]> = {
  book: "book",
  book_chapter: "book",
  conference_paper: "conference_paper",
  journal_article: "journal_article",
  other: "unclassified",
  patent: "unclassified",
};

function kmLinks(ids: readonly string[] | undefined) {
  return (ids ?? []).flatMap((id) => {
    const indicator = nexusKmIndicators.find((item) => item.id === id);
    return indicator ? [{ indicator, note: "" }] : [];
  });
}

/** Same completeness rule as other official records, applied to server data. */
function emptyFields(
  summary: PublicationSummary,
  type: NexusPublicationView["type"],
): PublicationCompletionFieldKey[] {
  const quartileApplies = type === "journal_article";
  return [
    ...(summary.title.trim() === "" ? (["title"] as const) : []),
    ...(type === "unclassified" ? (["type"] as const) : []),
    ...(quartileApplies && !summary.quartile ? (["quartile"] as const) : []),
    ...(summary.doi || summary.evidenceUrl ? [] : (["publisherUrl"] as const)),
  ];
}

export function nexusPublicationFromServer(
  locale: Locale,
  summary: PublicationSummary,
  detail?: PublicationDetail,
): NexusPublicationView {
  const type = publicationTypes[summary.workType];
  const quartileApplies = type === "journal_article";
  const doi = summary.doi?.trim() || undefined;
  const evidenceUrl = summary.evidenceUrl?.trim() || undefined;

  return {
    authors: (summary.authors ?? [])
      .toSorted((first, second) => first.authorOrder - second.authorOrder)
      .map((author) => ({
        id: `${summary.publicId}-${author.authorOrder}`,
        initials: personInitials(author.authorNameRaw),
        memberId: author.memberPublicId ?? undefined,
        name: author.authorNameRaw,
      })),
    citations: summary.citationCount,
    doi,
    evaluationPeriod: summary.year > 0 ? String(summary.year) : "",
    id: summary.publicId,
    identifier: detail?.issnL ?? undefined,
    kmLinks: kmLinks(summary.kmIndicators),
    ...divideEmptyFields(emptyFields(summary, type), summary.fieldResolutions),
    provenance: (summary.sources ?? []).map((source) =>
      provenanceOf(officialRecordsText(locale), locale, source),
    ),
    publicId: summary.publicId,
    publishedOn: summary.publishedOn ?? undefined,
    publisherUrl: doi ? `https://doi.org/${doi}` : evidenceUrl,
    quartile: quartileApplies ? (summary.quartile ?? undefined) : undefined,
    quartileApplies,
    recordedAt: formatAuditTimestamp(summary.createdAt, locale),
    reportedQuarter: summary.reportedQuarter ?? undefined,
    sourceReportedQuartile: summary.quartile ?? undefined,
    title: summary.title,
    type,
    updatedAt: formatAuditTimestamp(
      summary.updatedAt ?? summary.createdAt,
      locale,
    ),
    venue: summary.venue?.trim() ?? "",
    year: summary.year,
  };
}

export type NexusLoadState = "error" | "loading" | "ready";

/** Official publication catalogue from the server; the server applies the member filter. */
export function useNexusPublicationCatalog(memberPublicId?: string) {
  const locale = useLocale();
  const text = publicationsText(locale);
  const { divisionPublicId } = useNexusClusterScope();
  const [records, setRecords] = useState<NexusPublicationView[]>([]);
  const [state, setState] = useState<NexusLoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const [loadedAt, setLoadedAt] = useState<Date>();
  const latestRequest = useRef(0);

  const load = useCallback(() => {
    const request = ++latestRequest.current;
    setState("loading");
    listAllPublications({ divisionPublicId, memberPublicId })
      .then((publications) => {
        if (request !== latestRequest.current) return;
        setRecords(
          publications.map((publication) =>
            nexusPublicationFromServer(locale, publication),
          ),
        );
        setLoadedAt(new Date());
        setState("ready");
      })
      .catch((error: unknown) => {
        if (request !== latestRequest.current) return;
        setErrorMessage(
          apiErrorMessage(error, text.publikasiResmiBelumDapatDimuat, locale),
        );
        setState("error");
      });
  }, [divisionPublicId, locale, memberPublicId, text]);

  useLoadEffect(load);

  return { errorMessage, loadedAt, records, retry: load, state };
}

/** Detail of one publication (with authors), kept while the page is open. */
export function useNexusPublicationDetail(publicId: string | null) {
  const locale = useLocale();
  const text = publicationsText(locale);
  const cache = useRef(new Map<string, NexusPublicationView>());
  const latestRequest = useRef(0);
  const [detail, setDetail] = useState<{
    errorMessage?: string;
    notFound?: boolean;
    record?: NexusPublicationView;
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
      getPublication(id)
        .then((publication) => {
          if (request !== latestRequest.current) return;
          const record = nexusPublicationFromServer(
            locale,
            publication,
            publication,
          );
          cache.current.set(id, record);
          setDetail({ record, state: "ready" });
        })
        .catch((error: unknown) => {
          if (request !== latestRequest.current) return;
          setDetail({
            errorMessage: apiErrorMessage(
              error,
              text.rincianPublikasiBelumDapatDimuat,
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

/** Member name for the active member filter, when the account may read the directory. */
export function useNexusMemberName(
  memberPublicId: string | undefined,
  canReadMembers: boolean,
) {
  const [name, setName] = useState<string>();

  useEffect(() => {
    setName(undefined);
    if (!memberPublicId || !canReadMembers) return;
    let cancelled = false;
    getMember(memberPublicId)
      .then((member) => {
        if (!cancelled) setName(member.name);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [canReadMembers, memberPublicId]);

  return name;
}
