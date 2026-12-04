"use client";

import {
  DOCUMENT_UPLOAD_LIMIT_BYTES,
  RAG_LIBRARY_DEFAULT_PAGE_SIZE,
  RAG_LIBRARY_PAGE_SIZES,
} from "@configs/limits";
import { type ChangeEvent, useDeferredValue, useMemo, useState } from "react";
import { NexusTablePagination } from "@/components/workspace/table-pagination";
import {
  NexusWorkspaceSearch,
  NexusWorkspaceToolbar,
} from "@/components/workspace/workspace-controls";
import {
  NexusWorkspaceButton,
  NexusWorkspaceEmptyState,
  NexusWorkspaceLinkButton,
  NexusWorkspaceLoadError,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceIconPaths } from "@/components/workspace/workspace-icons";
import { NexusWorkspaceInfoHint } from "@/components/workspace/workspace-info-hint";
import {
  NexusWorkspaceMetrics,
  NexusWorkspacePage,
} from "@/components/workspace/workspace-page";
import {
  NexusWorkspaceMobileCard,
  type NexusWorkspaceRecordColumn,
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableBadge,
  NexusWorkspaceTablePrimary,
} from "@/components/workspace/workspace-records";
import {
  type NexusSelectConfig,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import { NexusWorkspaceTableSection } from "@/components/workspace/workspace-table";
import { getAutomationStatusLabel } from "@/features/automation-status/automation-status-content";
import { latestDocumentProcessingAttempt } from "@/features/document-workspace/document-content";
import { NexusDocumentNav } from "@/features/document-workspace/document-nav";
import { useNexusDocumentCatalog } from "@/features/document-workspace/document-server";
import styles from "@/features/rag-library/rag-library.module.css";
import type {
  NexusRagLibraryContent,
  RagDocument,
} from "@/features/rag-library/rag-library-content";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE } from "@/i18n/locales";
import { apiErrorMessage } from "@/lib/api-client";
import { reindexDocument, uploadDocument } from "@/lib/api-documents";
import { workspaceHref } from "@/lib/nexus-routes";

const [firstPageSize, ...otherPageSizes] = RAG_LIBRARY_PAGE_SIZES;

function DocumentIcon({ name }: { name: "document" | "queue" | "ready" }) {
  const shared = {
    document: "document",
    queue: "clock",
    ready: "check",
  } as const;

  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <NexusWorkspaceIconPaths name={shared[name]} />
    </svg>
  );
}

function statusTone(status: RagDocument["processingJob"]["status"]) {
  if (status === "succeeded") return "success" as const;
  if (status === "failed" || status === "failed_permanently")
    return "danger" as const;
  if (status === "running") return "info" as const;
  return "waiting" as const;
}

export function NexusRagLibrary({
  canCreateJob = true,
  content,
}: {
  canCreateJob?: boolean;
  content: NexusRagLibraryContent;
}) {
  const catalog = useNexusDocumentCatalog(content.locale);
  const documents = catalog.documents;
  const [isUploading, setIsUploading] = useState(false);
  const [reindexingId, setReindexingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    message: string;
    tone: "danger" | "success";
  } | null>(null);
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [status, setStatus] = useState("all");
  const [isStatusOpen, setIsStatusOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSizeValue, setPageSizeValue] = useState<string>(
    RAG_LIBRARY_DEFAULT_PAGE_SIZE,
  );
  const columns: readonly NexusWorkspaceRecordColumn[] = [
    { id: "primary", label: content.columns.document, primary: true },
    { id: "owner", label: content.columns.ownerUnit },
    { id: "status", label: content.columns.status },
    { id: "updated", label: content.columns.updated },
    { id: "action", label: content.columns.action },
  ];
  const statusConfig: NexusSelectConfig = {
    defaultValue: "all",
    id: "document-status",
    label: content.columns.status,
    options: [
      {
        label: content.allStatusesLabel,
        value: "all",
      },
      {
        label: getAutomationStatusLabel(content.locale, "succeeded"),
        tone: "completed",
        value: "succeeded",
      },
      {
        label: getAutomationStatusLabel(content.locale, "running"),
        tone: "waiting",
        value: "running",
      },
      {
        label: getAutomationStatusLabel(content.locale, "queued"),
        tone: "neutral",
        value: "queued",
      },
      {
        label: getAutomationStatusLabel(content.locale, "retrying"),
        tone: "needs-fix",
        value: "retrying",
      },
      {
        label: getAutomationStatusLabel(content.locale, "failed"),
        tone: "needs-fix",
        value: "failed",
      },
      {
        label: getAutomationStatusLabel(content.locale, "failed_permanently"),
        tone: "needs-fix",
        value: "failed_permanently",
      },
    ],
  };
  const pageSizeConfig: NexusSelectConfig = {
    defaultValue: RAG_LIBRARY_DEFAULT_PAGE_SIZE,
    id: "document-page-size",
    label: content.pageSizeLabel,
    options: [
      {
        label: fill(content.pageSizeOption, { size: firstPageSize }),
        value: firstPageSize,
      },
      ...otherPageSizes.map((size) => ({
        label: fill(content.pageSizeOption, { size }),
        value: size,
      })),
    ],
  };
  const filteredDocuments = useMemo(() => {
    const needle = deferredQuery
      .trim()
      .toLocaleLowerCase(INTL_LOCALE[content.locale]);
    return documents.filter(
      (document) =>
        (status === "all" ||
          (document.processingJob.status === status && !document.notIndexed)) &&
        (!needle ||
          `${document.title} ${document.ownerUnit} ${document.fileLabel}`
            .toLocaleLowerCase()
            .includes(needle)),
    );
  }, [content.locale, deferredQuery, documents, status]);
  const pageSize = Number(pageSizeValue);
  const totalPages = Math.max(
    1,
    Math.ceil(filteredDocuments.length / pageSize),
  );
  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const visibleDocuments = filteredDocuments.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const readyCount = documents.filter(
    (document) => document.processingJob.status === "succeeded",
  ).length;
  const queueCount = documents.filter(
    (document) =>
      document.processingJob.status === "queued" ||
      document.processingJob.status === "running" ||
      document.processingJob.status === "retrying",
  ).length;

  async function addDocument(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || isUploading) return;
    const extension = file.name.split(".").pop()?.toLocaleLowerCase();
    if (
      (extension !== "pdf" && extension !== "docx") ||
      file.size > DOCUMENT_UPLOAD_LIMIT_BYTES
    ) {
      setFeedback({ message: content.fileErrorLabel, tone: "danger" });
      return;
    }
    setIsUploading(true);
    setFeedback(null);
    try {
      await uploadDocument(file);
      catalog.reload();
      setCurrentPage(1);
      setFeedback({
        message: `${file.name} ${content.uploadSuccessLabel}`,
        tone: "success",
      });
    } catch (error) {
      setFeedback({
        message: apiErrorMessage(
          error,
          content.uploadErrorLabel,
          content.locale,
        ),
        tone: "danger",
      });
    } finally {
      setIsUploading(false);
    }
  }

  async function reindex(documentId: string) {
    setReindexingId(documentId);
    setFeedback(null);
    try {
      await reindexDocument(documentId);
      catalog.refresh(true);
    } catch (error) {
      setFeedback({
        message: apiErrorMessage(
          error,
          content.reindexErrorLabel,
          content.locale,
        ),
        tone: "danger",
      });
    } finally {
      setReindexingId(null);
    }
  }

  const rows = visibleDocuments.map((document) => {
    const processingStatus = document.processingJob.status;
    const failureReason = latestDocumentProcessingAttempt(document)?.reason;
    const tone = document.notIndexed
      ? ("waiting" as const)
      : statusTone(processingStatus);
    const questionHref = `${workspaceHref(
      content.locale,
      "ask-documents",
    )}?document=${encodeURIComponent(document.id)}`;
    const extractionHref = `${workspaceHref(
      content.locale,
      "extraction",
    )}?document=${encodeURIComponent(document.id)}`;
    const action =
      processingStatus === "succeeded" && document.capabilities.length > 0 ? (
        <span className={styles.documentActions} key={`${document.id}-action`}>
          {document.capabilities.includes("qa") ? (
            <NexusWorkspaceLinkButton href={questionHref}>
              {content.askActionLabel}
            </NexusWorkspaceLinkButton>
          ) : null}
          {canCreateJob && document.capabilities.includes("extraction") ? (
            <NexusWorkspaceLinkButton href={extractionHref}>
              {content.extractActionLabel}
            </NexusWorkspaceLinkButton>
          ) : null}
        </span>
      ) : canCreateJob &&
        processingStatus === "failed" &&
        !document.notIndexed ? (
        <NexusWorkspaceButton
          disabled={reindexingId !== null}
          key={`${document.id}-action`}
          onClick={() => void reindex(document.id)}
          type="button"
        >
          {reindexingId === document.id
            ? content.queueingLabel
            : content.reindexLabel}
        </NexusWorkspaceButton>
      ) : (
        <span className={styles.noAction} key={`${document.id}-action`}>
          —
        </span>
      );
    return {
      id: document.id,
      cells: {
        primary: (
          <NexusWorkspaceTablePrimary
            title={document.title}
            subtitle={document.fileLabel}
          />
        ),
        owner: document.ownerUnit,
        status: (
          <span className={styles.statusDetail}>
            <NexusWorkspaceTableBadge tone={tone}>
              {document.statusLabel}
            </NexusWorkspaceTableBadge>
            {failureReason ? (
              <NexusWorkspaceInfoHint
                label={content.issueLabel}
                text={failureReason}
              />
            ) : null}
          </span>
        ),
        updated: (
          <time dateTime={document.updatedAt}>{document.updatedLabel}</time>
        ),
        action,
      },
      mobile: (
        <NexusWorkspaceMobileCard
          action={action}
          eyebrow={
            <NexusWorkspaceTableBadge tone={tone}>
              {document.statusLabel}
            </NexusWorkspaceTableBadge>
          }
          meta={
            <dl>
              <div>
                <dt>{content.columns.owner}</dt>
                <dd>{document.ownerUnit}</dd>
              </div>
              <div>
                <dt>{content.columns.updatedAt}</dt>
                <dd>{document.updatedLabel}</dd>
              </div>
              <div>
                <dt>{content.columns.format}</dt>
                <dd>{document.fileLabel}</dd>
              </div>
              {failureReason ? (
                <div>
                  <dt>{content.issueLabel}</dt>
                  <dd>{failureReason}</dd>
                </div>
              ) : null}
            </dl>
          }
          title={document.title}
        />
      ),
    };
  });

  return (
    <NexusWorkspacePage
      actions={
        canCreateJob ? (
          <div className={styles.uploadActions}>
            <label className={styles.uploadButton}>
              {content.uploadLabel}
              <input
                disabled={isUploading}
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className={styles.fileInput}
                onChange={addDocument}
                type="file"
              />
            </label>
            <span>{content.uploadNote}</span>
          </div>
        ) : undefined
      }
      description={content.description}
      descriptionId="library-description"
      title={content.title}
      titleId="library-title"
    >
      <NexusWorkspaceMetrics
        locale={content.locale}
        metrics={[
          {
            icon: <DocumentIcon name="document" />,
            id: "documents",
            label: content.metrics.documentsLabel,
            tone: "completed",
            unit: content.metrics.unit,
            value: documents.length,
          },
          {
            icon: <DocumentIcon name="ready" />,
            id: "ready",
            label: content.metrics.readyLabel,
            tone: "completed",
            unit: content.metrics.unit,
            value: readyCount,
          },
          {
            icon: <DocumentIcon name="queue" />,
            id: "queue",
            label: content.metrics.queueLabel,
            tone: "waiting",
            unit: content.metrics.unit,
            value: queueCount,
          },
        ]}
      />

      <div className={styles.workspace}>
        <NexusDocumentNav locale={content.locale} />
        {feedback ? (
          <NexusWorkspaceNotice tone={feedback.tone}>
            {feedback.message}
          </NexusWorkspaceNotice>
        ) : null}
        <NexusWorkspaceToolbar>
          <NexusWorkspaceSearch
            label={content.searchLabel}
            name="document-search"
            onValueChange={(value) => {
              setQuery(value);
              setCurrentPage(1);
            }}
            placeholder={content.searchPlaceholder}
            value={query}
          />
          <NexusWorkspaceSelect
            config={statusConfig}
            isOpen={isStatusOpen}
            name="document-status"
            onOpenChange={setIsStatusOpen}
            onValueChange={(value) => {
              setStatus(value);
              setCurrentPage(1);
            }}
            value={status}
          />
        </NexusWorkspaceToolbar>
        <div aria-live="polite" className={styles.resultMeta}>
          {query !== deferredQuery
            ? content.updatingSearchLabel
            : fill(content.resultsFound, { count: filteredDocuments.length })}
        </div>

        <NexusWorkspaceTableSection
          guidance={content.tableGuidance}
          summary={fill(content.tableSummary, {
            filtered: filteredDocuments.length,
            total: documents.length,
          })}
          title={content.tableTitle}
          titleId="document-library-title"
        >
          <NexusWorkspaceRecordTable
            locale={content.locale}
            caption={content.title}
            columns={columns}
            empty={
              documents.length === 0 ? (
                <NexusWorkspaceEmptyState
                  locale={content.locale}
                  description={content.empty.noDocumentsDescription}
                  title={content.empty.noDocumentsTitle}
                  tone="search"
                />
              ) : (
                <NexusWorkspaceEmptyState
                  locale={content.locale}
                  description={content.empty.noMatchesDescription}
                  title={content.empty.noMatchesTitle}
                  tone="search"
                />
              )
            }
            error={
              catalog.state === "error" ? (
                <NexusWorkspaceLoadError
                  locale={content.locale}
                  description={catalog.errorMessage ?? content.loadErrorTitle}
                  onRetry={catalog.reload}
                  title={content.loadErrorTitle}
                />
              ) : undefined
            }
            isLoading={query !== deferredQuery || catalog.state === "loading"}
            pagination={
              <NexusTablePagination
                currentPage={safePage}
                itemCount={filteredDocuments.length}
                navigationLabel={content.pagination.navigationLabel}
                nextPageLabel={content.pagination.nextPageLabel}
                onPageChange={setCurrentPage}
                onPageSizeChange={(value) => {
                  setPageSizeValue(value);
                  setCurrentPage(1);
                }}
                pageLabel={content.pagination.pageLabel}
                pageSizeConfig={pageSizeConfig}
                pageSizeValue={pageSizeValue}
                previousPageLabel={content.pagination.previousPageLabel}
                rangePrefix={content.pagination.rangePrefix}
                totalUnit={content.pagination.totalUnit}
              />
            }
            rows={rows}
          />
        </NexusWorkspaceTableSection>
      </div>
    </NexusWorkspacePage>
  );
}
