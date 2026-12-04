"use client";

import { useState } from "react";
import { NexusWorkspaceLinkButton } from "@/components/workspace/workspace-elements";
import type { AuditReviewRecord } from "@/features/audit-review/audit-review-content";
import styles from "@/features/manual-submission/manual-submission.module.css";
import type { ManualKmSuggestion } from "@/features/manual-submission/manual-submission-model";
import {
  type ManualSubmissionText,
  manualSubmissionText,
} from "@/features/manual-submission/manual-submission-text";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import { workspaceHref } from "@/lib/nexus-routes";

type NexusManualSubmissionSuccessProps = {
  kmSuggestion: ManualKmSuggestion | null;
  noun: string;
  officialHref: string;
  officialLabel: string;
  onReset: () => void;
  record: AuditReviewRecord;
  /** Review case created by this submission; by default it looks up its code. */
  reviewHref?: string;
  subtypeLabel: string;
  titleLabel: string;
};

type SuccessGlyphName =
  | "calendar"
  | "check"
  | "copy"
  | "document"
  | "evidence"
  | "info"
  | "km"
  | "person"
  | "plus"
  | "review"
  | "send"
  | "team"
  | "type";

function SuccessGlyph({ name }: { name: SuccessGlyphName }) {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      {name === "calendar" ? (
        <>
          <rect height="16" rx="2" width="18" x="3" y="5" />
          <path d="M7 3v4M17 3v4M3 9h18M7 13h3M7 17h3M14 13h3" />
        </>
      ) : name === "check" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8 12.3 2.6 2.6 5.7-6" />
        </>
      ) : name === "copy" ? (
        <>
          <rect height="13" rx="2" width="11" x="9" y="8" />
          <path d="M15 8V5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3" />
        </>
      ) : name === "document" ? (
        <>
          <path d="M6 3h8l4 4v14H6zM14 3v5h4" />
          <path d="M9 12h6M9 16h6" />
        </>
      ) : name === "evidence" ? (
        <path d="m9.5 12.5 5.8-5.8a3.2 3.2 0 0 1 4.5 4.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.1-8.1M7.8 15.8l7.6-7.6" />
      ) : name === "info" ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 10v6M12 7h.01" />
        </>
      ) : name === "km" ? (
        <>
          <path d="M8.2 14.7a7 7 0 1 1 7.6 0c-.7.5-.8 1.1-.8 1.3H9c0-.2-.1-.8-.8-1.3Z" />
          <path d="M9 19h6M10.5 22h3" />
        </>
      ) : name === "person" ? (
        <>
          <circle cx="12" cy="8" r="3.5" />
          <path d="M5 21c.3-4 2.6-6 7-6s6.7 2 7 6" />
        </>
      ) : name === "plus" ? (
        <path d="M12 5v14M5 12h14" />
      ) : name === "review" ? (
        <>
          <rect height="16" rx="2" width="15" x="4.5" y="4" />
          <path d="M9 4V2.5h6V4M8.5 9h7M8.5 13h5M8.5 17h3" />
        </>
      ) : name === "send" ? (
        <path d="m3 10 18-7-6.5 18-3-7.5zM11.5 13.5 21 3" />
      ) : name === "team" ? (
        <>
          <circle cx="8" cy="8" r="3" />
          <circle cx="17" cy="9" r="2.5" />
          <path d="M2.5 20c.3-4 2-6 5.5-6s5.2 2 5.5 6M14 15c3.8-.5 6 1.2 6.5 4.5" />
        </>
      ) : name === "type" ? (
        <>
          <path d="M6 3h8l4 4v14H6zM14 3v5h4" />
          <rect height="5" rx="1" width="6" x="9" y="11" />
        </>
      ) : null}
    </svg>
  );
}

function evidenceSummary(
  text: ManualSubmissionText["success"],
  record: AuditReviewRecord,
) {
  const evidence = record.evidence[0];
  if (!evidence) return text.noEvidenceLink;

  try {
    const hostname = new URL(evidence.href ?? evidence.reference).hostname;
    return fill(text.oneHttpsLinkWithHost, {
      host: hostname.replace(/^www\./, ""),
    });
  } catch {
    return text.oneHttpsLink;
  }
}

function SuccessSummaryItem({
  icon,
  label,
  tone,
  value,
}: {
  icon: SuccessGlyphName;
  label: string;
  tone?: "blue" | "green" | "orange" | "purple";
  value: string;
}) {
  return (
    <div className={styles.successSummaryItem}>
      <span className={styles.successSummaryIcon} data-tone={tone ?? "blue"}>
        <SuccessGlyph name={icon} />
      </span>
      <div>
        <dt>{label}</dt>
        <dd>{value}</dd>
      </div>
    </div>
  );
}

export function NexusManualSubmissionSuccess({
  kmSuggestion,
  noun,
  officialHref,
  officialLabel,
  onReset,
  record,
  reviewHref,
  subtypeLabel,
  titleLabel,
}: NexusManualSubmissionSuccessProps) {
  const locale = useLocale();
  const text = manualSubmissionText(locale).success;
  const [copyStatus, setCopyStatus] = useState<"copied" | "failed" | "idle">(
    "idle",
  );
  const kmLabel = kmSuggestion
    ? `${kmSuggestion.indicator.id} — ${kmSuggestion.indicator.label}`
    : text.noKmYet;

  async function copySubmissionCode() {
    try {
      await navigator.clipboard.writeText(record.id);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("failed");
    }
  }

  return (
    <section
      aria-labelledby="manual-submission-page-title"
      className={`${styles.page} ${styles.successPage}`}
    >
      <header className={styles.successHero}>
        <span className={styles.successIcon}>
          <SuccessGlyph name="check" />
        </span>
        <h2 id="manual-submission-page-title">{text.title}</h2>
        <p>{fill(text.description, { noun })}</p>
      </header>

      <div className={styles.submissionReceipt}>
        <div className={styles.receiptCode}>
          <span>{text.codeLabel}</span>
          <div>
            <strong>{record.id}</strong>
            <button
              aria-label={fill(text.copyCodeAria, { id: record.id })}
              className={styles.copyButton}
              data-copied={copyStatus === "copied" || undefined}
              onClick={copySubmissionCode}
              title={text.copyCodeTitle}
              type="button"
            >
              <SuccessGlyph name="copy" />
            </button>
          </div>
          <p className={styles.receiptTime}>
            {fill(text.submittedAt, { time: record.discoveredAtLabel })}
          </p>
        </div>
        <output aria-live="polite" className={styles.copyFeedback}>
          {copyStatus === "copied"
            ? text.copied
            : copyStatus === "failed"
              ? text.copyFailed
              : ""}
        </output>
      </div>

      <section className={styles.nextSteps}>
        <h3>{text.nextStepsTitle}</h3>
        <ol>
          <li>
            <span className={styles.stepNumber}>1</span>
            <span className={styles.stepIcon}>
              <SuccessGlyph name="team" />
            </span>
            <div>
              <h4>{text.step1Title}</h4>
              <p>{text.step1Description}</p>
            </div>
          </li>
          <li>
            <span className={styles.stepNumber}>2</span>
            <span className={styles.stepIcon}>
              <SuccessGlyph name="review" />
            </span>
            <div>
              <h4>{text.step2Title}</h4>
              <p>{text.step2Description}</p>
            </div>
          </li>
          <li>
            <span className={styles.stepNumber}>3</span>
            <span className={styles.stepIcon}>
              <SuccessGlyph name="check" />
            </span>
            <div>
              <h4>{text.step3Title}</h4>
              <p>{text.step3Description}</p>
            </div>
          </li>
        </ol>
      </section>

      <section className={styles.receiptSummary}>
        <h3>{text.summaryTitle}</h3>
        <dl>
          <SuccessSummaryItem
            icon="document"
            label={titleLabel}
            value={record.title}
          />
          <SuccessSummaryItem
            icon="type"
            label={text.typeLabel}
            value={subtypeLabel}
          />
          <SuccessSummaryItem
            icon="calendar"
            label={text.evaluationPeriodLabel}
            tone="orange"
            value={record.evaluationPeriodLabel ?? text.evaluationPeriodUnset}
          />
          <SuccessSummaryItem
            icon="person"
            label={text.submittedByLabel}
            value={record.submittedBy}
          />
          <SuccessSummaryItem
            icon="evidence"
            label={text.evidenceLabel}
            tone="green"
            value={evidenceSummary(text, record)}
          />
          <SuccessSummaryItem
            icon="km"
            label={text.suggestedKmLabel}
            tone="purple"
            value={kmLabel}
          />
        </dl>
      </section>

      <div className={styles.successActions}>
        <NexusWorkspaceLinkButton
          href={
            reviewHref ??
            `${workspaceHref(locale, "reviews")}?record=${encodeURIComponent(record.id)}`
          }
          tone="primary"
        >
          <SuccessGlyph name="review" />
          {text.openInReview}
        </NexusWorkspaceLinkButton>
        <NexusWorkspaceLinkButton href={officialHref}>
          {fill(text.returnToOfficial, { label: officialLabel })}
        </NexusWorkspaceLinkButton>
        <button className={styles.successReset} onClick={onReset} type="button">
          <SuccessGlyph name="plus" />
          {fill(text.submitAnother, { noun })}
        </button>
      </div>

      <p className={styles.successHint}>
        <SuccessGlyph name="info" />
        {text.hint}
      </p>
    </section>
  );
}
