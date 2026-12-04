"use client";

import { NEXUS_BRAND } from "@configs/navigation";
import { kmIndicator } from "@data/content/nexus-km-indicators";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import {
  formatAuditTimestamp,
  personInitials,
} from "@/components/workspace/workspace-format";
import { NexusWorkspaceTableBadge } from "@/components/workspace/workspace-records";
import type {
  AuditOfficialMatch,
  AuditReviewField,
  AuditReviewRecord,
} from "@/features/audit-review/audit-review-content";
import drawerStyles from "@/features/audit-review/audit-review-drawer.module.css";
import {
  type AuditReviewMatching,
  type AuditRuntimeState,
  auditCurrentValue,
  auditDisplayValue,
  auditEffectiveSubtitle,
  auditEffectiveTitle,
  auditEvaluationPeriodLabel,
  auditRecordLabel,
  auditSourceTone,
  auditStatusLabel,
  auditStatusTone,
  type ReviewSectionIndexes,
} from "@/features/audit-review/audit-review-drawer-model";
import {
  type AuditReviewText,
  auditReviewText,
} from "@/features/audit-review/audit-review-text";
import { auditMatchingIsCurrent } from "@/features/review-session/review-session";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";

type AuditCandidateDetailsProps = {
  indexes: ReviewSectionIndexes;
  matching?: AuditReviewMatching;
  onSelectMatch: (matchId: string) => void;
  record: AuditReviewRecord;
  selectedMatch?: AuditOfficialMatch;
  state: AuditRuntimeState;
};

type SectionHeadingProps = {
  id: string;
  index: string;
  meta?: string;
  title: string;
};

const preferredWideMetadataFieldIds = new Set([
  "abstract",
  "activity_title",
  "authors",
  "description",
  "keywords",
  "summary",
  "title",
]);

function layoutMetadataFields(fields: AuditReviewField[]) {
  const layout: Array<{ field: AuditReviewField; isWide: boolean }> = [];
  let unmatchedField: (typeof layout)[number] | null = null;

  for (const field of fields) {
    const prefersWide = preferredWideMetadataFieldIds.has(field.id);

    if (prefersWide) {
      if (unmatchedField) {
        unmatchedField.isWide = true;
        unmatchedField = null;
      }

      layout.push({ field, isWide: true });
      continue;
    }

    const item = { field, isWide: false };
    layout.push(item);
    unmatchedField = unmatchedField ? null : item;
  }

  if (unmatchedField) {
    unmatchedField.isWide = true;
  }

  return layout;
}

export function AuditReviewSectionHeading({
  id,
  index,
  meta,
  title,
}: SectionHeadingProps) {
  return (
    <div className={drawerStyles.reviewSectionHeading}>
      <div>
        <span className={drawerStyles.reviewSectionIndex}>{index}</span>
        <h3 id={id}>{title}</h3>
      </div>
      {meta ? <p>{meta}</p> : null}
    </div>
  );
}

function ReviewPerson({
  descriptor,
  name,
}: {
  descriptor: string;
  name: string;
}) {
  return (
    <li>
      <span aria-hidden="true" className={drawerStyles.reviewPersonFallback}>
        {personInitials(name)}
      </span>
      <div>
        <b>{name}</b>
        <small>{descriptor}</small>
      </div>
    </li>
  );
}

function EvidenceIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="M6 2.8h5.5L16 7.3v9.9H6z" />
      <path d="M11.5 2.8v4.5H16M8.5 11h5M8.5 14h3.5" />
    </svg>
  );
}

function CandidateOverview({
  record,
  state,
  text,
}: Pick<AuditCandidateDetailsProps, "record" | "state"> & {
  text: AuditReviewText;
}) {
  const copy = text.detail.overview;
  return (
    <section
      aria-labelledby="audit-candidate-overview-title"
      className={drawerStyles.reviewOverview}
    >
      <div className={drawerStyles.reviewOverviewTop}>
        <div>
          <NexusWorkspaceTableBadge tone={auditSourceTone(record.source)}>
            {record.sourceLabel}
          </NexusWorkspaceTableBadge>
          <NexusWorkspaceTableBadge tone={auditStatusTone(state.status)}>
            {auditStatusLabel(state.status, text.page.statuses)}
          </NexusWorkspaceTableBadge>
        </div>
        <time dateTime={record.discoveredAt}>{record.discoveredAtLabel}</time>
      </div>
      <h3 id="audit-candidate-overview-title">
        {auditEffectiveTitle(record, state)}
      </h3>
      <p>{auditEffectiveSubtitle(record, state)}</p>

      <dl className={drawerStyles.reviewOverviewMeta}>
        <div>
          <dt>{copy.typeLabel}</dt>
          <dd>{record.typeLabel}</dd>
        </div>
        <div>
          <dt>{copy.ownerLabel}</dt>
          <dd>{record.owner}</dd>
        </div>
        <div>
          <dt>{copy.periodLabel}</dt>
          <dd>
            {auditEvaluationPeriodLabel(
              record,
              text.drawer.evaluationPeriodUnset,
            )}
          </dd>
        </div>
        <div>
          <dt>{copy.categoryLabel}</dt>
          <dd>{record.categoryLabel}</dd>
        </div>
      </dl>

      <div className={drawerStyles.reviewPeople}>
        <strong>{copy.relatedParties}</strong>
        <ul>
          <ReviewPerson
            descriptor={copy.candidatePartyRole}
            name={record.primaryPerson}
          />
          <ReviewPerson descriptor={copy.dataOwnerRole} name={record.owner} />
        </ul>
      </div>
    </section>
  );
}

function MetadataSection({
  indexes,
  locale,
  record,
  state,
  text,
}: AuditCandidateDetailsProps & {
  locale: Locale;
  text: AuditReviewText;
}) {
  const copy = text.detail.metadata;
  const intl = INTL_LOCALE[locale];
  const fields = record.fields.map((item) => ({
    ...item,
    value: auditDisplayValue(record, state, item.id),
  }));
  const availableCount = fields.filter(
    (item) => item.value.trim().length > 0 && item.value !== "—",
  ).length;
  const metadataLayout = layoutMetadataFields(fields);

  return (
    <section
      aria-labelledby="audit-candidate-metadata-title"
      className={drawerStyles.reviewSection}
    >
      <AuditReviewSectionHeading
        id="audit-candidate-metadata-title"
        index={indexes.metadata}
        meta={fill(copy.metaAvailableCount, {
          available: availableCount.toLocaleString(intl),
          total: fields.length.toLocaleString(intl),
        })}
        title={copy.title}
      />
      <p className={drawerStyles.reviewExplanation}>{copy.description}</p>
      <dl className={drawerStyles.reviewMetadataGrid}>
        {metadataLayout.map(({ field: item, isWide }) => {
          const isAvailable =
            item.value.trim().length > 0 && item.value !== "—";

          return (
            <div
              data-available={isAvailable || undefined}
              data-wide={isWide || undefined}
              key={item.id}
            >
              <dt>
                <span>{item.label}</span>
                <em>{isAvailable ? copy.available : copy.unavailable}</em>
              </dt>
              <dd>
                {isAvailable ? item.value : copy.unavailableFromCandidate}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

function MatchAssessment({
  state,
  text,
}: Pick<AuditCandidateDetailsProps, "state"> & { text: AuditReviewText }) {
  const copy = text.detail.assessment;
  const leadingMatch = state.matches.toSorted(
    (first, second) => second.score - first.score,
  )[0];
  if (!leadingMatch) return null;
  if (!auditMatchingIsCurrent(state)) {
    return (
      <section className={drawerStyles.reviewAssessment} data-tone="possible">
        <div>
          <strong>V{state.version}</strong>
          <span>{copy.latestVersionLabel}</span>
        </div>
        <div>
          <span>{copy.staleEyebrow}</span>
          <h3>{copy.staleTitle}</h3>
          <p>{copy.staleBody}</p>
        </div>
      </section>
    );
  }
  const exactIdentifier = leadingMatch.verdict === "same_identifier";

  return (
    <section
      className={drawerStyles.reviewAssessment}
      data-tone={leadingMatch.verdict}
    >
      <div>
        <strong>{leadingMatch.score}%</strong>
        <span>{copy.highestScoreLabel}</span>
      </div>
      <div>
        <span>{leadingMatch.verdictLabel}</span>
        <h3>
          {exactIdentifier ? copy.exactIdentifierTitle : copy.matchCompareTitle}
        </h3>
        <p>
          {exactIdentifier ? copy.exactIdentifierBody : copy.matchCompareBody}
        </p>
      </div>
    </section>
  );
}

function OfficialMatchSection({
  indexes,
  locale,
  matching,
  onSelectMatch,
  record,
  selectedMatch,
  state,
  text,
}: Pick<
  AuditCandidateDetailsProps,
  | "indexes"
  | "matching"
  | "onSelectMatch"
  | "record"
  | "selectedMatch"
  | "state"
> & {
  locale: Locale;
  text: AuditReviewText;
}) {
  const copy = text.detail.matches;
  const intl = INTL_LOCALE[locale];
  return (
    <section
      aria-labelledby="audit-official-match-title"
      className={drawerStyles.reviewSection}
    >
      <AuditReviewSectionHeading
        id="audit-official-match-title"
        index={indexes.match}
        meta={
          matching?.state === "loading"
            ? copy.metaLoading
            : matching?.state === "error"
              ? copy.metaError
              : state.matches.length > 0
                ? fill(copy.metaCount, {
                    count: state.matches.length.toLocaleString(intl),
                  })
                : copy.metaEmpty
        }
        title={copy.title}
      />
      {matching?.state === "loading" ? (
        <NexusWorkspaceNotice>{copy.loadingNotice}</NexusWorkspaceNotice>
      ) : matching?.state === "error" ? (
        <div className={drawerStyles.reviewMatchError}>
          <NexusWorkspaceNotice tone="danger">
            {matching.errorMessage ?? copy.loadErrorFallback}
          </NexusWorkspaceNotice>
          {matching.onRetry ? (
            <NexusWorkspaceButton onClick={matching.onRetry} type="button">
              {copy.reloadButton}
            </NexusWorkspaceButton>
          ) : null}
        </div>
      ) : state.matches.length > 0 ? (
        <div className={drawerStyles.reviewMatchList}>
          {state.matches.map((match, index) => {
            const isSelected = selectedMatch?.id === match.id;
            const exactIdentifier = match.verdict === "same_identifier";

            return (
              <label
                className={drawerStyles.reviewMatchCard}
                data-selected={isSelected || undefined}
                key={match.id}
              >
                <input
                  checked={isSelected}
                  name="audit-official-match"
                  onChange={() => onSelectMatch(match.id)}
                  type="radio"
                />
                <span className={drawerStyles.reviewRadio} />
                <span className={drawerStyles.reviewMatchRank}>
                  {index + 1}
                </span>
                <span className={drawerStyles.reviewMatchCopy}>
                  <strong>{match.title}</strong>
                  <small>
                    {fill(copy.cardMeta, {
                      id: auditRecordLabel(match.id),
                      period: auditEvaluationPeriodLabel(
                        record,
                        text.drawer.evaluationPeriodUnset,
                      ),
                    })}
                  </small>
                  <em>
                    {exactIdentifier
                      ? copy.exactIdentifierHint
                      : copy.similarMetadataHint}
                  </em>
                  <b>
                    {fill(copy.sourcePlusBrand, {
                      brand: NEXUS_BRAND.name,
                      source: record.sourceLabel,
                    })}
                  </b>
                </span>
                <span className={drawerStyles.reviewMatchScore}>
                  <strong>
                    {auditMatchingIsCurrent(state) ? `${match.score}%` : "—"}
                  </strong>
                  <small>
                    {auditMatchingIsCurrent(state)
                      ? match.verdictLabel
                      : copy.recalculateLabel}
                  </small>
                </span>
              </label>
            );
          })}
        </div>
      ) : (
        <NexusWorkspaceNotice>{copy.emptyNotice}</NexusWorkspaceNotice>
      )}
    </section>
  );
}

function ComparisonSection({
  indexes,
  locale,
  record,
  selectedMatch,
  state,
  text,
}: AuditCandidateDetailsProps & {
  locale: Locale;
  text: AuditReviewText;
}) {
  const copy = text.detail.comparison;
  const intl = INTL_LOCALE[locale];
  if (!selectedMatch) {
    if (state.matches.length < 2) return null;

    return (
      <section
        aria-labelledby="audit-comparison-title"
        className={drawerStyles.reviewSection}
      >
        <AuditReviewSectionHeading
          id="audit-comparison-title"
          index={indexes.comparison}
          meta={copy.noTargetMeta}
          title={copy.title}
        />
        <NexusWorkspaceNotice>{copy.noTargetNotice}</NexusWorkspaceNotice>
      </section>
    );
  }
  const comparisons = selectedMatch.comparisons.map((comparison) => {
    const currentValue = auditCurrentValue(record, state, comparison.fieldId);
    const normalizedCurrent = currentValue.trim().toLowerCase();
    const normalizedOfficial = comparison.officialValue.trim().toLowerCase();
    const changed =
      state.correction?.fieldIds.includes(comparison.fieldId) ?? false;

    if (!normalizedCurrent) {
      return {
        ...comparison,
        candidateValue: currentValue,
        status: "missing" as const,
        statusLabel: copy.statusMissing,
      };
    }
    if (normalizedCurrent === normalizedOfficial) {
      return {
        ...comparison,
        candidateValue: currentValue,
        status: "same" as const,
        statusLabel: copy.statusSame,
      };
    }
    if (changed) {
      return {
        ...comparison,
        candidateValue: currentValue,
        status: "different" as const,
        statusLabel: copy.statusRecalculate,
      };
    }
    return { ...comparison, candidateValue: currentValue };
  });
  const differentCount = comparisons.filter(
    (item) => item.status !== "same",
  ).length;
  const sameCount = comparisons.length - differentCount;

  return (
    <section
      aria-labelledby="audit-comparison-title"
      className={drawerStyles.reviewSection}
    >
      <AuditReviewSectionHeading
        id="audit-comparison-title"
        index={indexes.comparison}
        meta={fill(copy.vsMeta, { id: auditRecordLabel(selectedMatch.id) })}
        title={copy.title}
      />
      <div className={drawerStyles.reviewComparisonSummary}>
        <strong>
          {fill(copy.summaryDifferent, {
            count: differentCount.toLocaleString(intl),
          })}
        </strong>
        <span>
          {fill(copy.summarySame, { count: sameCount.toLocaleString(intl) })}
        </span>
      </div>
      <div className={drawerStyles.reviewComparisonList}>
        {comparisons.map((comparison) => {
          return (
            <article key={comparison.fieldId}>
              <header>
                <h4>{comparison.label}</h4>
                <span data-tone={comparison.status}>
                  {comparison.statusLabel}
                </span>
              </header>
              <div>
                <div>
                  <span>{copy.incomingHeader}</span>
                  <p>{comparison.candidateValue || copy.statusMissing}</p>
                </div>
                <div>
                  <span>{copy.officialHeader}</span>
                  <p>{comparison.officialValue}</p>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function RevisionSection({
  locale,
  record,
  state,
  text,
}: Pick<AuditCandidateDetailsProps, "record" | "state"> & {
  locale: Locale;
  text: AuditReviewText;
}) {
  if (!state.correction) return null;
  const copy = text.detail.revision;
  const intl = INTL_LOCALE[locale];

  return (
    <section
      aria-labelledby="audit-revision-title"
      className={drawerStyles.reviewSection}
    >
      <AuditReviewSectionHeading
        id="audit-revision-title"
        index="↺"
        meta={copy.meta}
        title={fill(copy.title, {
          version: state.correction.version.toLocaleString(intl),
        })}
      />
      <div className={drawerStyles.reviewDiffList}>
        {state.correction.fieldIds.map((fieldId) => {
          const item = record.fields.find(
            (candidate) => candidate.id === fieldId,
          );
          if (!item) return null;

          return (
            <article key={fieldId}>
              <strong>{item.label}</strong>
              <div>
                <span>{copy.beforeLabel}</span>
                <p>
                  {state.correction?.before[fieldId] ||
                    text.detail.comparison.statusMissing}
                </p>
              </div>
              <div>
                <span>{copy.afterLabel}</span>
                <p>{state.correction?.after[fieldId] || copy.clearedLabel}</p>
              </div>
            </article>
          );
        })}
        <p className={drawerStyles.reviewDiffNote}>
          <strong>{copy.evidenceBasisLabel}</strong>
          {state.correction.evidenceNote || copy.evidenceBasisEmpty}
        </p>
      </div>
    </section>
  );
}

function SourceEvidenceSection({
  indexes,
  locale,
  record,
  selectedMatch,
  state,
  text,
}: AuditCandidateDetailsProps & {
  locale: Locale;
  text: AuditReviewText;
}) {
  const copy = text.detail.sourceEvidence;
  const intl = INTL_LOCALE[locale];
  const kpiResolution = state.decision?.kpiResolution;
  const displayedKpiLinks =
    kpiResolution?.status === "changed" || kpiResolution?.status === "confirmed"
      ? kpiResolution.indicatorIds.map((indicatorId) => ({
          evidenceRule:
            record.kpiLinks.find((link) => link.indicator.id === indicatorId)
              ?.evidenceRule ?? copy.reviewerAssignedRule,
          indicator: kmIndicator(indicatorId),
        }))
      : kpiResolution?.status === "removed" ||
          kpiResolution?.status === "undetermined"
        ? []
        : record.kpiLinks;
  return (
    <section
      aria-labelledby="audit-source-title"
      className={drawerStyles.reviewSection}
    >
      <AuditReviewSectionHeading
        id="audit-source-title"
        index={indexes.source}
        meta={copy.meta}
        title={copy.title}
      />
      <div className={drawerStyles.reviewSourceColumns}>
        <article>
          <header>
            <strong>{copy.incomingTitle}</strong>
            <span>{record.sourceLabel}</span>
          </header>
          <dl>
            <div>
              <dt>{copy.receivedLabel}</dt>
              <dd>{record.discoveredAtLabel}</dd>
            </div>
            <div>
              <dt>{copy.versionLabel}</dt>
              <dd>V{state.version}</dd>
            </div>
            <div>
              <dt>{copy.submittedByLabel}</dt>
              <dd>{state.latestSubmittedBy}</dd>
            </div>
          </dl>
          <p>
            {record.typeLabel} · {record.categoryLabel}
          </p>
        </article>
        <article>
          <header>
            <strong>{copy.officialTitle}</strong>
            <span>
              {selectedMatch ? NEXUS_BRAND.name : copy.unavailableTag}
            </span>
          </header>
          <dl>
            <div>
              <dt>{copy.recordKeyLabel}</dt>
              <dd>
                {selectedMatch
                  ? auditRecordLabel(selectedMatch.id)
                  : copy.noRecordKey}
              </dd>
            </div>
            <div>
              <dt>{copy.statusLabel}</dt>
              <dd>
                {selectedMatch ? copy.comparisonAvailable : copy.newDataLabel}
              </dd>
            </div>
          </dl>
          <p>
            {selectedMatch ? copy.officialSafeNote : copy.noInternalMatchNote}
          </p>
        </article>
      </div>

      <div className={drawerStyles.reviewEvidenceBlock}>
        <strong>{copy.evidenceHeading}</strong>
        {record.evidence.length > 0 ? (
          <ul>
            {record.evidence.map((item) => (
              <li key={item.id}>
                <span
                  aria-hidden="true"
                  className={drawerStyles.reviewEvidenceIcon}
                >
                  <EvidenceIcon />
                </span>
                <div>
                  <b>{item.label}</b>
                  <small>
                    {item.sourceLabel} · {item.reference}
                  </small>
                </div>
                {item.href ? (
                  <a href={item.href} rel="noreferrer" target="_blank">
                    {copy.openEvidence}
                  </a>
                ) : (
                  <span className={drawerStyles.reviewEvidenceUnavailable}>
                    {copy.noEvidenceLink}
                  </span>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <NexusWorkspaceNotice>{copy.noEvidenceNotice}</NexusWorkspaceNotice>
        )}
      </div>

      <div className={drawerStyles.reviewKpiLinks}>
        {displayedKpiLinks.length > 0 ? (
          displayedKpiLinks.map((link) => (
            <article
              className={drawerStyles.reviewKpiCallout}
              key={link.indicator.id}
            >
              <span>
                {record.kpiLinksSuggested
                  ? kpiResolution?.status === "changed"
                    ? copy.kpiChanged
                    : kpiResolution?.status === "confirmed"
                      ? copy.kpiConfirmed
                      : state.status === "needs_fix"
                        ? copy.kpiSuggestedNeedsFix
                        : copy.kpiSuggestedWaiting
                  : copy.kpiEvaluationLink}{" "}
                · {link.indicator.id} ·{link.indicator.category}
              </span>
              <strong>{link.indicator.label}</strong>
              <p>
                <b>
                  {record.kpiLinksSuggested
                    ? copy.kpiBasisLabel
                    : copy.kpiMinimumLabel}
                </b>{" "}
                {link.evidenceRule}
              </p>
            </article>
          ))
        ) : (
          <NexusWorkspaceNotice>
            {kpiResolution?.status === "removed"
              ? copy.kpiRemovedNotice
              : kpiResolution?.status === "undetermined"
                ? copy.kpiUndeterminedNotice
                : (record.kpiUnresolvedHint ?? copy.kpiDefaultNotice)}
          </NexusWorkspaceNotice>
        )}
      </div>

      <details className={drawerStyles.reviewProvenance}>
        <summary>{copy.provenanceSummary}</summary>
        <dl>
          <div>
            <dt>{copy.provenanceJob}</dt>
            <dd>{record.provenance.jobId ?? copy.unavailableTag}</dd>
          </div>
          <div>
            <dt>{copy.provenanceAttempt}</dt>
            <dd>{record.provenance.attempt ?? copy.unavailableTag}</dd>
          </div>
          <div>
            <dt>{copy.provenanceParser}</dt>
            <dd>{record.provenance.parser ?? copy.unavailableTag}</dd>
          </div>
          <div>
            <dt>{copy.provenanceRetrievedAt}</dt>
            <dd>{record.provenance.retrievedAt ?? copy.unavailableTag}</dd>
          </div>
          <div>
            <dt>{copy.provenanceSourceKey}</dt>
            <dd>{record.provenance.sourceKey ?? copy.unavailableTag}</dd>
          </div>
          <div>
            <dt>{copy.provenanceFingerprint}</dt>
            <dd>{record.provenance.fingerprint ?? copy.unavailableTag}</dd>
          </div>
        </dl>
      </details>

      <details className={drawerStyles.reviewHistory}>
        <summary>
          {fill(copy.historySummary, {
            count: state.history.length.toLocaleString(intl),
          })}
        </summary>
        <ol>
          {state.history.map((entry) => (
            <li key={entry.id}>
              <i />
              <div>
                <strong>{entry.label}</strong>
                <span>
                  {entry.actor} ·{" "}
                  {formatAuditTimestamp(entry.occurredAt, locale)}
                  {entry.selfReview ? copy.selfReviewSuffix : ""}
                </span>
                {entry.note ? <p>{entry.note}</p> : null}
                {entry.changes?.length ? (
                  <ul>
                    {entry.changes.map((change) => {
                      const field = record.fields.find(
                        (item) => item.id === change.fieldId,
                      );
                      return (
                        <li key={`${entry.id}-${change.fieldId}`}>
                          {field?.label ?? change.fieldId}:{" "}
                          {change.before || "—"}
                          {" → "}
                          {change.after || "—"}
                        </li>
                      );
                    })}
                  </ul>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}

export function AuditCandidateDetails({
  indexes,
  matching,
  onSelectMatch,
  record,
  selectedMatch,
  state,
}: AuditCandidateDetailsProps) {
  const locale = useLocale();
  const text = auditReviewText(locale);
  const intl = INTL_LOCALE[locale];
  const banner = text.detail.revisionBanner;

  return (
    <>
      <CandidateOverview record={record} state={state} text={text} />
      {state.correction && state.status !== "completed" ? (
        <section className={drawerStyles.reviewRevisionBanner}>
          <span aria-hidden="true">✓</span>
          <div>
            <strong>
              {fill(banner.title, {
                version: state.correction.version.toLocaleString(intl),
              })}
            </strong>
            <p>{banner.body}</p>
          </div>
        </section>
      ) : null}
      <MetadataSection
        indexes={indexes}
        locale={locale}
        onSelectMatch={onSelectMatch}
        record={record}
        selectedMatch={selectedMatch}
        state={state}
        text={text}
      />
      <MatchAssessment state={state} text={text} />
      <OfficialMatchSection
        indexes={indexes}
        locale={locale}
        matching={matching}
        onSelectMatch={onSelectMatch}
        record={record}
        selectedMatch={selectedMatch}
        state={state}
        text={text}
      />
      <ComparisonSection
        indexes={indexes}
        locale={locale}
        onSelectMatch={onSelectMatch}
        record={record}
        selectedMatch={selectedMatch}
        state={state}
        text={text}
      />
      <RevisionSection
        locale={locale}
        record={record}
        state={state}
        text={text}
      />
      <SourceEvidenceSection
        indexes={indexes}
        locale={locale}
        onSelectMatch={onSelectMatch}
        record={record}
        selectedMatch={selectedMatch}
        state={state}
        text={text}
      />
    </>
  );
}
