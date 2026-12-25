"use client";

import { type FormEvent, useEffect, useState } from "react";
import {
  NexusWorkspaceButton,
  NexusWorkspaceCard,
  NexusWorkspaceField,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { formatAuditTimestamp } from "@/components/workspace/workspace-format";
import {
  NexusWorkspaceMetrics,
  NexusWorkspacePage,
} from "@/components/workspace/workspace-page";
import { NexusWorkspaceTableBadge } from "@/components/workspace/workspace-records";
import {
  type NexusSelectConfig,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import { apiErrorMessage } from "@/lib/api-client";
import {
  askDocuments,
  listRagHistory,
  type RagAnswer,
  type RagHistoryItem,
} from "@/lib/api-rag";
import { NexusDocumentNav } from "@/shared/document-workspace/document-nav";
import { useNexusDocumentCatalog } from "@/shared/document-workspace/document-server";
import styles from "./rag-qa.module.css";
import type { NexusRagQaContent, RagExchange } from "./rag-qa-content";

function QaIcon({ name }: { name: "answer" | "document" | "source" }) {
  if (name === "document")
    return (
      <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
        <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6" />
      </svg>
    );
  if (name === "source")
    return (
      <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
        <path d="M7 4h10v16H7zM10 8h4M10 12h4M10 16h3" />
      </svg>
    );
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M5 5h14v11H9l-4 4zM9 9h6M9 12h4" />
    </svg>
  );
}

function languageLabel(
  language: string,
  languages: NexusRagQaContent["languages"],
) {
  return language === "en" ? languages.en : languages.id;
}

function exchangeFromAnswer(
  result: RagAnswer,
  locale: NexusRagQaContent["locale"],
  languages: NexusRagQaContent["languages"],
): RagExchange {
  const bySource = new Map<string, RagExchange["sources"][number]>();
  for (const [index, citation] of result.citations.entries()) {
    const source = bySource.get(citation.documentPublicId) ?? {
      documentTitle: citation.documentTitle,
      id: citation.documentPublicId,
      passages: [],
    };
    source.passages.push({
      id: `${citation.documentPublicId}-${index}`,
      page: citation.pageNo,
      quote: citation.quoteText,
    });
    bySource.set(citation.documentPublicId, source);
  }
  return {
    answer: result.isRefused
      ? (result.refusalReason?.[locale] ?? "")
      : (result.answer ?? ""),
    askedAt: result.generatedAt,
    askedAtLabel: formatAuditTimestamp(result.generatedAt, locale),
    citationCount: result.citations.length,
    id: result.queryPublicId,
    question: result.question,
    questionLanguageLabel: languageLabel(result.language, languages),
    sources: [...bySource.values()],
    supported: !result.isRefused,
  };
}

function exchangeFromHistory(
  item: RagHistoryItem,
  locale: NexusRagQaContent["locale"],
  languages: NexusRagQaContent["languages"],
): RagExchange {
  return {
    answer: item.isRefused
      ? (item.refusalReason?.[locale] ?? "")
      : (item.answer ?? ""),
    askedAt: item.askedAt,
    askedAtLabel: formatAuditTimestamp(item.askedAt, locale),
    citationCount: item.citationsCount,
    id: item.queryPublicId,
    question: item.question,
    questionLanguageLabel: languageLabel(item.language, languages),
    sources: [],
    supported: !item.isRefused,
  };
}

export function NexusRagQa({
  content,
  initialDocumentId,
}: {
  content: NexusRagQaContent;
  initialDocumentId?: string;
}) {
  const catalog = useNexusDocumentCatalog(content.locale);
  const readyDocuments = catalog.documents.filter(
    (document) => document.processingJob.status === "succeeded",
  );
  const [query, setQuery] = useState("");
  const [exchanges, setExchanges] = useState<RagExchange[]>([]);
  const [historyError, setHistoryError] = useState("");
  const [error, setError] = useState("");
  const [isAsking, setIsAsking] = useState(false);
  const [scope, setScope] = useState(initialDocumentId || "all");
  const [isScopeOpen, setIsScopeOpen] = useState(false);
  const activeScope =
    scope === "all" ||
    catalog.state === "loading" ||
    readyDocuments.some((document) => document.id === scope)
      ? scope
      : "all";

  useEffect(() => {
    let cancelled = false;
    listRagHistory()
      .then((items) => {
        if (cancelled) return;
        setExchanges((current) => [
          ...current,
          ...items
            .map((item) =>
              exchangeFromHistory(item, content.locale, content.languages),
            )
            .filter(
              (item) => !current.some((existing) => existing.id === item.id),
            ),
        ]);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setHistoryError(
          apiErrorMessage(cause, content.historyLoadErrorLabel, content.locale),
        );
      });
    return () => {
      cancelled = true;
    };
  }, [content.historyLoadErrorLabel, content.languages, content.locale]);

  const scopeConfig: NexusSelectConfig = {
    defaultValue: "all",
    id: "qa-document-scope",
    label: content.scopeLabel,
    options: [
      {
        label: content.scopeAllLabel,
        value: "all",
      },
      ...readyDocuments.map((document) => ({
        label: document.title,
        value: document.id,
      })),
    ],
  };
  const supportedCount = exchanges.filter(
    (exchange) => exchange.supported,
  ).length;
  const citationCount = exchanges.reduce(
    (total, exchange) => total + exchange.citationCount,
    0,
  );

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = query.trim();
    if (isAsking) return;
    if (question.length < 3) {
      setError(content.emptyQuestionLabel);
      return;
    }
    setError("");
    setIsAsking(true);
    try {
      const result = await askDocuments({
        documentPublicIds: activeScope === "all" ? undefined : [activeScope],
        language: content.locale,
        question,
      });
      setExchanges((current) => [
        exchangeFromAnswer(result, content.locale, content.languages),
        ...current,
      ]);
      // The next question may already be in the field while this answer was awaited.
      setQuery((current) => (current.trim() === question ? "" : current));
    } catch (cause) {
      setError(apiErrorMessage(cause, content.askErrorLabel, content.locale));
    } finally {
      setIsAsking(false);
    }
  }

  return (
    <NexusWorkspacePage
      description={content.description}
      descriptionId="qa-description"
      title={content.title}
      titleId="qa-title"
    >
      <NexusWorkspaceMetrics
        locale={content.locale}
        metrics={[
          {
            icon: <QaIcon name="document" />,
            id: "documents",
            label: content.metrics.documentsLabel,
            tone: "completed",
            unit: content.metrics.documentsUnit,
            value: readyDocuments.length,
          },
          {
            icon: <QaIcon name="answer" />,
            id: "answers",
            label: content.metrics.answersLabel,
            tone: "waiting",
            unit: content.metrics.answersUnit,
            value: exchanges.length,
          },
          {
            icon: <QaIcon name="source" />,
            id: "citations",
            label: content.metrics.citationsLabel,
            tone:
              supportedCount === exchanges.length ? "completed" : "needs-fix",
            unit: content.metrics.citationsUnit,
            value: citationCount,
          },
        ]}
      />

      <div className={styles.workspace}>
        <NexusDocumentNav locale={content.locale} />
        <NexusWorkspaceCard title={content.askCardTitle}>
          <form className={styles.askForm} onSubmit={ask}>
            <NexusWorkspaceField
              aria-describedby={error ? "rag-question-error" : undefined}
              autoComplete="off"
              id="rag-question"
              label={content.queryLabel}
              name="question"
              onChange={(event) => setQuery(event.target.value)}
              placeholder={content.queryPlaceholder}
              value={query}
            />
            <div className={styles.scopeField}>
              <span>{scopeConfig.label}</span>
              <NexusWorkspaceSelect
                config={scopeConfig}
                isOpen={isScopeOpen}
                name="qa-document-scope"
                onOpenChange={setIsScopeOpen}
                onValueChange={(value) => {
                  setScope(value);
                  setError("");
                }}
                value={activeScope}
              />
            </div>
            <NexusWorkspaceButton
              disabled={isAsking}
              tone="primary"
              type="submit"
            >
              {content.askLabel}
            </NexusWorkspaceButton>
          </form>
          {error ? (
            <div
              className={styles.formMessage}
              id="rag-question-error"
              role="alert"
            >
              <NexusWorkspaceNotice tone="danger">{error}</NexusWorkspaceNotice>
            </div>
          ) : null}
        </NexusWorkspaceCard>

        <section aria-labelledby="qa-history-title" className={styles.history}>
          <header className={styles.historyHeader}>
            <div>
              <h3 id="qa-history-title">{content.historyTitle}</h3>
              <p>
                {exchanges.length} {content.questionCountUnit}
              </p>
            </div>
          </header>
          {historyError ? (
            <NexusWorkspaceNotice tone="danger">
              {historyError}
            </NexusWorkspaceNotice>
          ) : null}
          {exchanges.length === 0 && !historyError ? (
            <p className={styles.exchangeMeta}>{content.historyEmptyLabel}</p>
          ) : null}
          <ol className={styles.exchangeList}>
            {exchanges.map((exchange) => (
              <li className={styles.exchange} key={exchange.id}>
                <div className={styles.exchangeHeader}>
                  <div>
                    <span className={styles.eyebrow}>
                      {content.questionEyebrow}
                    </span>
                    <h4>{exchange.question}</h4>
                  </div>
                  <NexusWorkspaceTableBadge
                    tone={exchange.supported ? "success" : "danger"}
                  >
                    {exchange.supported
                      ? content.supportedLabel
                      : content.unsupportedLabel}
                  </NexusWorkspaceTableBadge>
                </div>
                <p className={styles.answer}>{exchange.answer}</p>
                <p className={styles.exchangeMeta}>
                  {exchange.questionLanguageLabel} ·{" "}
                  <time dateTime={exchange.askedAt}>
                    {exchange.askedAtLabel}
                  </time>
                  {exchange.sources.length === 0 && exchange.citationCount > 0
                    ? ` · ${exchange.citationCount} ${content.citationUnit}`
                    : ""}
                </p>
                {exchange.sources.length > 0 ? (
                  <details className={styles.citations}>
                    <summary>
                      {content.citationsTitle} ({exchange.citationCount})
                    </summary>
                    <ul>
                      {exchange.sources.map((source) => (
                        <li key={source.id}>
                          <strong>{source.documentTitle}</strong>
                          {source.passages.map((passage) => (
                            <blockquote key={passage.id}>
                              <span>
                                {content.pageLabel} {passage.page}
                              </span>
                              <p>{passage.quote}</p>
                            </blockquote>
                          ))}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </NexusWorkspacePage>
  );
}
