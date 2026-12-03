"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getAutomationStatusLabel } from "@/components/nexus-automation-status/nexus-automation-status-content";
import type { AutomationJobStatus } from "@/components/nexus-automation-status/nexus-automation-status-types";
import type { NexusDocumentRecord } from "@/components/nexus-document-workspace/nexus-document-content";
import { formatTimestamp } from "@/components/nexus-workspace-ui/nexus-workspace-format";
import type { Locale } from "@/i18n/locales";
import { apiErrorMessage } from "@/lib/api-client";
import { type DocumentSummary, listAllDocuments } from "@/lib/api-documents";
import { useLoadEffect } from "@/lib/use-load-effect";

/**
 * Translates server documents to the Documents page; index status comes from the rag_index job on
 * the server.
 */

function processingStatus(document: DocumentSummary): AutomationJobStatus {
  if (document.indexStatus === "ready") return "succeeded";
  if (document.indexStatus === "running") return "running";
  if (
    document.indexStatus === "failed" ||
    document.indexStatus === "not_indexed"
  ) {
    return "failed";
  }
  return "queued";
}

function fileLabel(document: DocumentSummary) {
  const extension =
    document.originalName.split(".").pop()?.toLocaleUpperCase() ?? "";
  const size = (document.sizeBytes / (1024 * 1024)).toFixed(1);
  return `${extension} · ${size} MB`;
}

export function nexusDocumentFromServer(
  document: DocumentSummary,
  locale: Locale,
): NexusDocumentRecord {
  const status = processingStatus(document);
  const notIndexed = document.indexStatus === "not_indexed";
  return {
    capabilities: status === "succeeded" ? ["qa", "extraction"] : [],
    fileLabel: fileLabel(document),
    id: document.publicId,
    notIndexed,
    ownerUnit: document.ownerEmail ?? "-",
    processingHistory: [],
    processingJob: {
      attempts: [{ attemptedAt: document.createdAt, number: 1, status }],
      correlationId: document.publicId,
      finishedAt: status === "succeeded" ? document.createdAt : undefined,
      id: document.publicId,
      requestedAt: document.createdAt,
      requestedByActorId: "",
      status,
    },
    statusLabel: notIndexed
      ? locale === "id"
        ? "Tidak diindeks"
        : "Not indexed"
      : getAutomationStatusLabel(locale, status),
    title: document.title,
    updatedAt: document.createdAt,
    updatedLabel: formatTimestamp(document.createdAt),
  };
}

const indexRefreshMs = 5000;

export type NexusDocumentLoadState = "error" | "loading" | "ready";

/** Documents from the server, loaded when the page opens and reloadable after an upload. */
export function useNexusDocumentCatalog(locale: Locale) {
  const [documents, setDocuments] = useState<NexusDocumentRecord[]>([]);
  const [state, setState] = useState<NexusDocumentLoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const latestRequest = useRef(0);

  const load = useCallback(
    (silent = false) => {
      const request = ++latestRequest.current;
      if (!silent) setState("loading");
      listAllDocuments()
        .then((items) => {
          if (request !== latestRequest.current) return;
          setDocuments(
            items.map((item) => nexusDocumentFromServer(item, locale)),
          );
          setErrorMessage(undefined);
          setState("ready");
        })
        .catch((error: unknown) => {
          if (request !== latestRequest.current || silent) return;
          setErrorMessage(
            apiErrorMessage(
              error,
              locale === "id"
                ? "Dokumen belum dapat dimuat."
                : "Documents could not be loaded.",
              locale,
            ),
          );
          setState("error");
        });
    },
    [locale],
  );
  const reload = useCallback(() => load(), [load]);

  useLoadEffect(reload);

  // Index status is read again while documents are still being processed.
  const isIndexing = documents.some(
    (document) =>
      document.processingJob.status === "queued" ||
      document.processingJob.status === "running",
  );
  useEffect(() => {
    if (!isIndexing) return;
    const timer = setInterval(() => load(true), indexRefreshMs);
    return () => clearInterval(timer);
  }, [isIndexing, load]);

  return { documents, errorMessage, reload, refresh: load, state };
}
