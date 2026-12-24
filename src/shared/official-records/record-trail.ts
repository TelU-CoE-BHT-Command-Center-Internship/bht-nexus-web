"use client";

import { useEffect, useMemo, useState } from "react";
import {
  displayRecordId,
  formatAuditTimestamp,
} from "@/components/workspace/workspace-format";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, LOCALES, type Locale } from "@/i18n/locales";
import { workspaceHref } from "@/i18n/nexus-routes";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorKind } from "@/lib/api-client";
import {
  getRecordTrail,
  type RecordTrail,
  type RecordTrailCorrection,
  type RecordTrailDecision,
  type RecordTrailHouse,
  type RecordTrailSource,
} from "@/lib/api-record-trail";
import {
  type OfficialRecordsText,
  officialRecordsText,
} from "@/shared/official-records/official-records-text";

/**
 * Trail of one official record from the server: the sources that formed it and the last review
 * decision that approved it. Same shape as the Source and Review decision sections in the detail of
 * every Official Data home.
 */

export type NexusRecordTrailProvenance = {
  capturedAt: string;
  identifier: string;
  note?: string;
  /** Name of the source, in the page language. */
  source: string;
  /** Which source system, independent of the language. */
  sourceCode: keyof OfficialRecordsText["sources"];
  sourceUrl?: string;
};

export type NexusRecordTrailReview = {
  candidateId: string;
  /** The decision, in the page language. */
  decision: string;
  note: string;
  reviewedAt: string;
  reviewer: string;
};

/** One direct correction, ready to show in the correction history. */
export type NexusRecordTrailCorrection = {
  changes: { label: string; value: string }[];
  correctedAt: string;
  corrector: string;
  id: string;
  reason: string;
};

export type NexusRecordTrailState =
  /** "closed": this account may read the record but not its history. */
  | { state: "closed" | "error" | "idle" | "loading" }
  | {
      corrections: NexusRecordTrailCorrection[];
      provenance: NexusRecordTrailProvenance[];
      review?: NexusRecordTrailReview;
      state: "ready";
    };

/** Source names the server may send, as keys of `sources` in the words file. */
const sourceCodes: Record<string, keyof OfficialRecordsText["sources"]> = {
  document: "document",
  google_scholar: "google_scholar",
  manual: "manual",
  rag: "document",
  sinta: "sinta",
};

export function provenanceOf(
  text: OfficialRecordsText,
  locale: Locale,
  source: Pick<RecordTrailSource, "capturedAt" | "source" | "sourceUrl"> &
    Partial<RecordTrailSource>,
): NexusRecordTrailProvenance {
  const code = sourceCodes[source.source] ?? "manual";
  const reference = source.reference?.trim();
  return {
    capturedAt: formatAuditTimestamp(source.capturedAt, locale),
    identifier:
      code === "manual" && reference
        ? fill(text.receipt, { id: displayRecordId(reference) })
        : (source.sourceUrl ?? reference ?? text.notRecorded),
    note:
      code in text.sourceNotes
        ? text.sourceNotes[code as keyof OfficialRecordsText["sourceNotes"]]
        : undefined,
    source: text.sources[code],
    sourceCode: code,
    sourceUrl: source.sourceUrl ?? undefined,
  };
}

function reviewOf(
  text: OfficialRecordsText,
  locale: Locale,
  decisions: readonly RecordTrailDecision[],
): NexusRecordTrailReview | undefined {
  const approvals = decisions.filter(
    (decision) => decision.decision === "approve",
  );
  const latest = approvals[0];
  if (!latest) return undefined;
  const firstPromotion = approvals.findLast(
    (decision) => decision.purpose === "promotion",
  );
  const decision =
    latest.purpose === "completion"
      ? text.decisions.completion
      : latest === firstPromotion
        ? text.decisions.promotion
        : text.decisions.linked;
  return {
    candidateId: displayRecordId(latest.reviewCasePublicId),
    decision,
    note:
      latest.reason?.trim() ||
      (latest.purpose === "completion"
        ? text.decisionNotes.completion
        : text.decisionNotes.approval),
    reviewedAt: formatAuditTimestamp(latest.decidedAt, locale),
    reviewer: latest.reviewerName,
  };
}

function correctionValue(
  text: OfficialRecordsText,
  locale: Locale,
  key: string,
  value: string,
): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
      year: "numeric",
    }).format(new Date(`${value}T00:00:00Z`));
  }
  if (key === "kmIndicators") return value || text.noKmIndicator;
  if (key === "reportedQuarter") {
    return value ? fill(text.quarter, { value }) : text.emptied;
  }
  if (key === "workType") {
    return (
      text.workTypes[value as keyof OfficialRecordsText["workTypes"]] ?? value
    );
  }
  return value;
}

function correctionOf(
  text: OfficialRecordsText,
  locale: Locale,
  correction: RecordTrailCorrection,
): NexusRecordTrailCorrection {
  return {
    changes: Object.entries(correction.changes).map(([key, value]) => ({
      label:
        text.correctionLabels[
          key as keyof OfficialRecordsText["correctionLabels"]
        ] ?? key,
      value: correctionValue(text, locale, key, value),
    })),
    correctedAt: formatAuditTimestamp(correction.correctedAt, locale),
    corrector: correction.correctorName,
    id: correction.correctionPublicId,
    reason: correction.reason,
  };
}

export function nexusRecordTrailView(
  locale: Locale,
  trail: RecordTrail,
): NexusRecordTrailState {
  const text = officialRecordsText(locale);
  return {
    corrections: trail.corrections.map((correction) =>
      correctionOf(text, locale, correction),
    ),
    provenance: trail.sources.map((source) =>
      provenanceOf(text, locale, source),
    ),
    review: reviewOf(text, locale, trail.decisions),
    state: "ready",
  };
}

const houseAddresses: Record<string, RecordTrailHouse> = {
  academic: "academics",
  activities: "activities",
  "intellectual-property": "intellectual-properties",
  contracts: "contracts-proposals",
  publications: "publications",
};

/** Official Data home link in either language, to the trail house. */
const housesByHref: Record<string, RecordTrailHouse> = Object.fromEntries(
  Object.entries(houseAddresses).flatMap(([address, house]) =>
    LOCALES.map((locale) => [workspaceHref(locale, address), house] as const),
  ),
);

/** Trail data home from an Official Data home link, e.g. from Monitoring. */
export function nexusRecordTrailHouse(
  houseHref: string,
): RecordTrailHouse | undefined {
  return housesByHref[houseHref.split(/[?#]/)[0] ?? ""];
}

/** Number of direct corrections loaded for this record. */
export function nexusRecordTrailCorrectionCount(
  trail: NexusRecordTrailState,
): number {
  return trail.state === "ready" ? trail.corrections.length : 0;
}

/**
 * Trail of the record being opened; re-read each time the detail opens or `revision` changes, e.g.
 * after the record is corrected.
 */
export function useNexusRecordTrail(
  house: RecordTrailHouse | undefined,
  publicId: string | undefined,
  revision?: string,
): NexusRecordTrailState {
  const locale = useLocale();
  const [trail, setTrail] = useState<NexusRecordTrailState>({
    state: house && publicId ? "loading" : "idle",
  });

  const request = useMemo(
    () => (house && publicId ? { house, publicId, revision } : undefined),
    [house, publicId, revision],
  );

  useEffect(() => {
    if (!request) {
      setTrail({ state: "idle" });
      return;
    }
    let cancelled = false;
    setTrail({ state: "loading" });
    getRecordTrail(request.house, request.publicId)
      .then((result) => {
        if (!cancelled) setTrail(nexusRecordTrailView(locale, result));
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        const kind = apiErrorKind(error);
        const isClosed = kind === "forbidden" || kind === "not-found";
        setTrail({ state: isClosed ? "closed" : "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [request, locale]);

  return trail;
}

/** Note of the Source section when there is no source card to show. */
export function nexusRecordTrailSourcesMessage(
  trail: NexusRecordTrailState,
  locale: Locale,
): string {
  const text = officialRecordsText(locale);
  if (trail.state === "loading") return text.sourcesLoading;
  if (trail.state === "closed") return text.historyClosed;
  if (trail.state === "error") return text.sourcesError;
  return text.sourcesNone;
}

/** Note of the Review decision section when no decision has been approved. */
export function nexusRecordTrailReviewMessage(
  trail: NexusRecordTrailState,
  locale: Locale,
): string {
  const text = officialRecordsText(locale);
  if (trail.state === "loading") return text.reviewLoading;
  if (trail.state === "closed") return text.historyClosed;
  if (trail.state === "error") return text.reviewError;
  return text.reviewNone;
}
