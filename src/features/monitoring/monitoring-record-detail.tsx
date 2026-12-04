"use client";

import Link from "next/link";
import { useState } from "react";
import badgeStyles from "@/components/workspace/workspace-badges.module.css";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import detail from "@/components/workspace/workspace-detail.module.css";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { displayRecordId } from "@/components/workspace/workspace-format";
import styles from "@/features/monitoring/monitoring.module.css";
import {
  type MonitoringDrawersText,
  monitoringDrawersText,
} from "@/features/monitoring/monitoring-drawers-text";
import { MonitoringRecordCorrection } from "@/features/monitoring/monitoring-record-correction";
import { MonitoringIcon } from "@/features/monitoring/monitoring-ui";
import type { MonitoringRecordView } from "@/features/monitoring/monitoring-view";
import type {
  OfficialRecordCorrectionChange,
  OfficialRecordCorrectionValues,
} from "@/features/official-records/official-record-corrections";
import { officialRecordsText } from "@/features/official-records/official-records-text";
import {
  nexusRecordTrailHouse,
  nexusRecordTrailReviewMessage,
  nexusRecordTrailSourcesMessage,
  useNexusRecordTrail,
} from "@/features/official-records/record-trail";
import { NexusRecordTrailCorrections } from "@/features/official-records/record-trail-corrections";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import { workspaceHref } from "@/lib/nexus-routes";

function ArrowIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
      <path d="M3 8h10M9 4l4 4-4 4" />
    </svg>
  );
}

function ExternalIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
      <path d="M6.5 3.5H3.5v9h9v-3M9.5 3.5h3v3M12.5 3.5 7 9" />
    </svg>
  );
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div className={detail.metaItem}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function DetailField({
  label,
  value,
  wide = false,
}: {
  label: string;
  value: string;
  wide?: boolean;
}) {
  return (
    <div className={wide ? detail.wideMetadata : undefined}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/**
 * State of a record's evidence. The sentence says what the official record really knows, without
 * promising a link that does not exist.
 */
function evidenceExplanation(
  record: MonitoringRecordView,
  text: MonitoringDrawersText["recordDetail"],
) {
  if (record.evidenceUrl) {
    return text.evidencePublic;
  }
  if (record.evidenceTone === "waiting") {
    return text.evidenceWaiting;
  }
  return text.evidenceInternal;
}

/**
 * Detail of one official record forming the achievement, using the same detail frame as
 * Publications and Review. Staff with the review decision permission can correct the fields that
 * decide counting here. The correction is stored on the same official record, so Official Data and
 * Monitoring always agree, and it shows in the correction history.
 */
export function MonitoringRecordDetail({
  businessDateLabel,
  canCorrect,
  indicatorId,
  onClose,
  onCorrect,
  record,
}: {
  /** Name of the date that sets the quarter, following the indicator's rule. */
  businessDateLabel: string;
  canCorrect: boolean;
  indicatorId: string;
  onClose: () => void;
  onCorrect: (input: {
    changes: readonly OfficialRecordCorrectionChange[];
    reason: string;
    values: OfficialRecordCorrectionValues;
  }) => Promise<string | undefined>;
  record: MonitoringRecordView;
}) {
  const locale = useLocale();
  const { recordDetail: text } = monitoringDrawersText(locale);
  const officialText = officialRecordsText(locale);
  const [correctionCount, setCorrectionCount] = useState(0);
  const trail = useNexusRecordTrail(
    nexusRecordTrailHouse(record.houseHref),
    record.publicId,
    String(correctionCount),
  );
  const provenance: typeof record.provenance =
    trail.state === "ready" ? trail.provenance : record.provenance;
  const review: typeof record.review =
    trail.state === "ready" ? trail.review : record.review;
  const isComplete = record.quality === "complete";
  const [mode, setMode] = useState<"correct" | "read">("read");
  const [correctionDirty, setCorrectionDirty] = useState(false);
  const [discardTarget, setDiscardTarget] = useState<"close" | "read" | null>(
    null,
  );
  const [savedNotice, setSavedNotice] = useState("");

  function requestLeave(target: "close" | "read") {
    if (mode === "correct" && correctionDirty) {
      setDiscardTarget(target);
      return;
    }
    if (target === "close") onClose();
    else setMode("read");
  }

  if (mode === "correct") {
    return (
      <>
        <NexusWorkspaceDrawer
          closeLabel={text.closeCorrectionLabel}
          description={text.correctionDescription}
          eyebrow={`${displayRecordId(record.publicId)} · ${indicatorId}`}
          onClose={() => requestLeave("close")}
          title={text.correctionTitle}
        >
          <MonitoringRecordCorrection
            onCancel={() => requestLeave("read")}
            onDirtyChange={setCorrectionDirty}
            onSubmit={async (input) => {
              const error = await onCorrect(input);
              if (error) return error;
              setCorrectionCount((count) => count + 1);
              setCorrectionDirty(false);
              setMode("read");
              setSavedNotice(text.correctionSavedNotice);
              return undefined;
            }}
            record={record}
          />
        </NexusWorkspaceDrawer>
        {discardTarget ? (
          <NexusWorkspaceConfirmDialog
            cancelLabel={text.discardCorrectionCancel}
            confirmLabel={text.discardCorrectionConfirm}
            description={text.discardCorrectionDescription}
            onCancel={() => setDiscardTarget(null)}
            onConfirm={() => {
              const target = discardTarget;
              setDiscardTarget(null);
              setCorrectionDirty(false);
              if (target === "close") onClose();
              else setMode("read");
            }}
            title={text.discardCorrectionTitle}
            tone="warning"
          />
        ) : null}
      </>
    );
  }

  return (
    <NexusWorkspaceDrawer
      closeLabel={text.closeLabel}
      description={text.description}
      eyebrow={`${displayRecordId(record.publicId)} · ${indicatorId}`}
      onClose={onClose}
      title={text.title}
    >
      {savedNotice ? (
        <NexusWorkspaceNotice tone="success">
          {savedNotice}
        </NexusWorkspaceNotice>
      ) : null}
      <section
        aria-labelledby="monitoring-record-overview-title"
        className={detail.overview}
      >
        <div className={detail.overviewTop}>
          <div>
            <span className={badgeStyles.officialBadge}>
              <MonitoringIcon name="check" />
              {text.officialBadge}
            </span>
            <span
              className={badgeStyles.qualityBadge}
              data-quality={record.quality}
            >
              {officialText.quality[record.quality]}
            </span>
          </div>
          <time>{fill(text.updatedAt, { time: record.updatedAt })}</time>
        </div>
        <h3 id="monitoring-record-overview-title">{record.title}</h3>
        <p>{record.subtitle}</p>

        <dl className={detail.metaGrid}>
          <MetaItem label={text.kmIndicatorLabel} value={indicatorId} />
          <MetaItem label={text.dataHomeLabel} value={record.houseLabel} />
          <MetaItem
            label={businessDateLabel}
            value={record.businessDateLabel ?? text.notRecorded}
          />
          <MetaItem
            label={text.quarterLabel}
            value={record.quarterLabel ?? text.notMapped}
          />
        </dl>

        {canCorrect ? (
          <div className={styles.recordCorrectAction}>
            <NexusWorkspaceButton
              onClick={() => {
                setSavedNotice("");
                setMode("correct");
              }}
              tone="primary"
              type="button"
            >
              {text.correctButton}
            </NexusWorkspaceButton>
            <span>{text.correctHint}</span>
          </div>
        ) : null}
      </section>

      {isComplete ? null : (
        <aside className={detail.completenessNotice}>
          <MonitoringIcon name="alert" />
          <div>
            <strong>{text.incompleteTitle}</strong>
            <p>{text.incompleteDescription}</p>
          </div>
        </aside>
      )}

      <section
        aria-labelledby="monitoring-record-metadata-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>01</span>
            <h3 id="monitoring-record-metadata-title">{text.metadataTitle}</h3>
          </div>
          <p>{fill(text.metadataSubtitle, { house: record.houseLabel })}</p>
        </div>

        <dl aria-label={text.metadataTitle} className={detail.metadataDetails}>
          <DetailField label={text.recordIdLabel} value={record.publicId} />
          <DetailField
            label={text.completenessLabel}
            value={officialText.quality[record.quality]}
          />
          {record.metadata.map((field) => (
            <DetailField
              key={field.label}
              label={field.label}
              value={field.value}
              wide={field.wide}
            />
          ))}
        </dl>
      </section>

      <section
        aria-labelledby="monitoring-record-link-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>02</span>
            <h3 id="monitoring-record-link-title">{text.linkTitle}</h3>
          </div>
          <p>{text.linkSubtitle}</p>
        </div>

        <p className={detail.explanation}>{record.linkNote}</p>

        <dl aria-label={text.linkAriaLabel} className={detail.metadataDetails}>
          <DetailField
            label={text.countingLabel}
            value={record.counting.label}
          />
          <DetailField
            label={text.quarterBasisLabel}
            value={
              record.quarterBasis === "tanggal"
                ? `${businessDateLabel} ${record.businessDateLabel} · ${record.quarterLabel}`
                : record.quarterBasis === "dilaporkan"
                  ? `${record.quarterLabel}${record.reportedQuarterSource ? ` (${record.reportedQuarterSource})` : ""}`
                  : record.businessDateLabel
                    ? `${businessDateLabel} ${record.businessDateLabel} · ${record.quarterLabel}`
                    : text.quarterBasisEmpty
            }
          />
          {record.counting.reason ? (
            <DetailField
              label={text.reasonLabel}
              value={
                canCorrect && record.counting.state !== "counted"
                  ? fill(text.countingReasonWithCorrectHint, {
                      reason: record.counting.reason,
                    })
                  : record.counting.reason
              }
              wide
            />
          ) : null}
        </dl>

        <Link
          className={detail.reviewLink}
          href={record.houseHref}
          prefetch={false}
        >
          {fill(text.openHouse, { house: record.houseLabel })} <ArrowIcon />
        </Link>
      </section>

      <section
        aria-labelledby="monitoring-record-evidence-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>03</span>
            <h3 id="monitoring-record-evidence-title">{text.evidenceTitle}</h3>
          </div>
          <p>{text.evidenceSubtitle}</p>
        </div>

        <p className={detail.explanation}>
          {evidenceExplanation(record, text)}
        </p>

        <dl
          aria-label={text.evidenceAriaLabel}
          className={detail.metadataDetails}
        >
          <DetailField
            label={text.evidenceStatusLabel}
            value={record.evidenceLabel}
            wide={!record.evidenceNote}
          />
          {record.evidenceNote ? (
            <DetailField
              label={text.evidenceNoteLabel}
              value={record.evidenceNote}
            />
          ) : null}
        </dl>

        {record.evidenceUrl ? (
          <a
            className={detail.reviewLink}
            href={record.evidenceUrl}
            rel="noreferrer"
            target="_blank"
          >
            {text.openEvidenceSource} <ExternalIcon />
          </a>
        ) : null}
      </section>

      <section
        aria-labelledby="monitoring-record-sources-title"
        className={detail.detailSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>04</span>
            <h3 id="monitoring-record-sources-title">{text.sourcesTitle}</h3>
          </div>
          <p>{text.sourcesSubtitle}</p>
        </div>

        {provenance.length === 0 ? (
          <dl
            aria-label={text.sourcesAriaLabel}
            className={detail.metadataDetails}
          >
            <DetailField
              label={text.dataOriginLabel}
              value={nexusRecordTrailSourcesMessage(trail, locale)}
              wide
            />
          </dl>
        ) : (
          <div className={detail.provenanceGrid}>
            {provenance.map((source) => (
              <article
                className={detail.provenanceCard}
                key={`${source.source}-${source.identifier}`}
              >
                <header>
                  <span className={detail.sourceIcon}>
                    <MonitoringIcon name="database" />
                  </span>
                  <div>
                    <strong>{source.source}</strong>
                    <span className={badgeStyles.sourceBadge}>
                      {text.formingSourceBadge}
                    </span>
                  </div>
                </header>
                <dl>
                  <div>
                    <dt>{text.sourceLocationLabel}</dt>
                    <dd>{source.identifier}</dd>
                  </div>
                  <div>
                    <dt>{text.capturedAtLabel}</dt>
                    <dd>{source.capturedAt}</dd>
                  </div>
                </dl>
                {source.note ? (
                  <p className={detail.provenanceNote}>{source.note}</p>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>

      <section
        aria-labelledby="monitoring-record-review-title"
        className={detail.reviewSection}
      >
        <div className={detail.sectionHeading}>
          <div>
            <span className={detail.sectionIndex}>05</span>
            <h3 id="monitoring-record-review-title">{text.reviewTitle}</h3>
          </div>
          <p>{text.reviewSubtitle}</p>
        </div>

        {review ? (
          <div className={detail.reviewDecision}>
            <span className={detail.reviewCheck}>
              <MonitoringIcon name="check" />
            </span>
            <div>
              <strong>{review.decision}</strong>
              <p>{review.note}</p>
              <small>
                {review.reviewer} · {review.reviewedAt}
              </small>
            </div>
          </div>
        ) : (
          <p className={detail.explanation}>
            {nexusRecordTrailReviewMessage(trail, locale)}
          </p>
        )}

        <Link
          className={detail.reviewLink}
          href={workspaceHref(locale, "reviews")}
          prefetch={false}
        >
          {text.openReviews} <ArrowIcon />
        </Link>
      </section>

      <NexusRecordTrailCorrections
        sectionIndex="06"
        titleId="monitoring-record-corrections-title"
        trail={trail}
      />
    </NexusWorkspaceDrawer>
  );
}
