"use client";

import {
  MONITORING_CORRECTION_MIN_YEAR,
  MONITORING_PERIOD_MAX_YEAR,
} from "@configs/limits";
import { type FormEvent, useEffect, useState } from "react";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceFormField } from "@/components/workspace/workspace-form-field";
import { useNexusWorkspaceUnsavedChanges } from "@/components/workspace/workspace-unsaved-changes";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import { isRupiahAmount } from "@/lib/rupiah";
import {
  kmIndicator,
  type NexusKmIndicatorId,
} from "@/shared/content/nexus-km-indicators";
import { intellectualPropertyText } from "@/shared/official-records/intellectual-property-text";
import { kmIndicatorLabel } from "@/shared/official-records/monitoring-core-text";
import { nexusEvaluations } from "@/shared/official-records/monitoring-evaluation";
import { nexusQuarterLabels } from "@/shared/official-records/monitoring-quarter";
import {
  type OfficialRecordCorrectionChange,
  type OfficialRecordCorrectionValues,
  type OfficialRecordQuarter,
  officialRecordCorrectionLabels,
} from "@/shared/official-records/official-record-corrections";
import { publicationsText } from "@/shared/official-records/publications-text";
import { manualSubmissionText } from "@/shared/review-session/manual-submission-text";
import styles from "./monitoring.module.css";
import { monitoringDrawersText } from "./monitoring-drawers-text";
import type { MonitoringRecordView } from "./monitoring-view";

const publicationTypes = [
  "journal_article",
  "conference_paper",
  "book",
  "unclassified",
] as const;

const protections = [
  "patent",
  "copyright",
  "industrial_design",
  "trademark",
  "unclassified",
] as const;

/** The fields of a contract or proposal that are typed as text. */
const contractTextFields = ["funding", "partner", "referenceNumber"] as const;

type CorrectionDraft = {
  businessDate: string;
  funding: string;
  kmIds: readonly NexusKmIndicatorId[];
  partner: string;
  protection: string;
  publicationType: string;
  quartile: string;
  reason: string;
  referenceNumber: string;
  registrationNumber: string;
  reportedQuarter: string;
  year: string;
};

function initialDraft(record: MonitoringRecordView): CorrectionDraft {
  const { correction } = record;
  return {
    businessDate: correction.businessDateIso,
    funding: correction.funding ?? "",
    kmIds: correction.kmIds,
    partner: correction.partner ?? "",
    protection: correction.protection ?? "",
    publicationType: correction.publicationType ?? "",
    quartile: correction.quartile ?? "",
    reason: "",
    referenceNumber: correction.referenceNumber ?? "",
    registrationNumber: correction.registrationNumber ?? "",
    reportedQuarter: correction.reportedQuarter
      ? String(correction.reportedQuarter)
      : "",
    year: correction.year === null ? "" : String(correction.year),
  };
}

function quarterText(value: string, notMapped: string) {
  return value
    ? nexusQuarterLabels[Number(value) as OfficialRecordQuarter]
    : notMapped;
}

function sameIds(
  first: readonly NexusKmIndicatorId[],
  second: readonly NexusKmIndicatorId[],
) {
  return (
    first.length === second.length && first.every((id) => second.includes(id))
  );
}

/**
 * Direct correction of the fields that decide whether and when a record is counted. The server
 * stores the new value on the same official record, so the Official Data home and all Monitoring
 * figures change with it, and every correction is recorded with its reason, corrector and time.
 */
export function MonitoringRecordCorrection({
  onCancel,
  onDirtyChange,
  onSubmit,
  record,
}: {
  onCancel: () => void;
  onDirtyChange: (dirty: boolean) => void;
  onSubmit: (input: {
    changes: readonly OfficialRecordCorrectionChange[];
    reason: string;
    values: OfficialRecordCorrectionValues;
  }) => Promise<string | undefined>;
  record: MonitoringRecordView;
}) {
  const locale = useLocale();
  const { recordCorrection: text } = monitoringDrawersText(locale);
  const correctionLabels = officialRecordCorrectionLabels(locale);
  const { correction } = record;
  const supportsYear =
    correction.family === "publications" ||
    correction.family === "intellectual-property" ||
    correction.family === "academic";
  const [start] = useState(() => initialDraft(record));
  const [draft, setDraft] = useState(start);
  const [submitted, setSubmitted] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const kmOptions = [
    ...nexusEvaluations
      .filter((evaluation) => evaluation.sourceFamily === correction.family)
      .map((evaluation) => evaluation.indicator),
    ...correction.kmIds
      .filter(
        (id) =>
          !nexusEvaluations.some(
            (evaluation) =>
              evaluation.indicator.id === id &&
              evaluation.sourceFamily === correction.family,
          ),
      )
      .map(kmIndicator),
  ];

  const values: OfficialRecordCorrectionValues = {};
  const changes: OfficialRecordCorrectionChange[] = [];
  function track<K extends keyof OfficialRecordCorrectionValues>(
    field: K,
    before: string,
    after: string,
    value: OfficialRecordCorrectionValues[K],
  ) {
    if (before === after) return;
    values[field] = value;
    changes.push({
      after: after || text.cleared,
      before: before || text.notRecorded,
      field,
      label: correctionLabels[field],
    });
  }

  if (correction.businessDateField) {
    track(
      "businessDate",
      start.businessDate,
      draft.businessDate,
      draft.businessDate,
    );
  }
  if (supportsYear) {
    track(
      "year",
      start.year,
      draft.year.trim(),
      draft.year.trim() ? Number(draft.year) : null,
    );
  }
  track(
    "reportedQuarter",
    quarterText(start.reportedQuarter, text.notMapped),
    quarterText(draft.reportedQuarter, text.notMapped),
    draft.reportedQuarter
      ? (Number(draft.reportedQuarter) as OfficialRecordQuarter)
      : null,
  );
  if (correction.family === "publications") {
    track(
      "publicationType",
      start.publicationType,
      draft.publicationType,
      draft.publicationType as OfficialRecordCorrectionValues["publicationType"],
    );
    const quartile =
      draft.publicationType === "journal_article" ? draft.quartile : "";
    track(
      "quartile",
      start.quartile,
      quartile,
      (quartile || null) as OfficialRecordCorrectionValues["quartile"],
    );
  }
  if (correction.family === "intellectual-property") {
    track(
      "protection",
      start.protection,
      draft.protection,
      draft.protection as OfficialRecordCorrectionValues["protection"],
    );
    track(
      "registrationNumber",
      start.registrationNumber,
      draft.registrationNumber.trim(),
      draft.registrationNumber.trim(),
    );
  }
  if (correction.family === "contracts") {
    for (const key of contractTextFields) {
      track(key, start[key], draft[key].trim(), draft[key].trim());
    }
  }
  if (!sameIds(start.kmIds, draft.kmIds)) {
    values.kmIds = [...draft.kmIds];
    changes.push({
      after: draft.kmIds.join(", ") || text.noIndicatorLink,
      before: start.kmIds.join(", ") || text.noIndicatorLink,
      field: "kmIds",
      label: correctionLabels.kmIds,
    });
  }

  const yearNumber = Number(draft.year);
  const yearError =
    supportsYear &&
    draft.year.trim() &&
    (!Number.isInteger(yearNumber) ||
      yearNumber < MONITORING_CORRECTION_MIN_YEAR ||
      yearNumber > MONITORING_PERIOD_MAX_YEAR)
      ? text.yearFormatError
      : "";
  const dateYearConflict =
    supportsYear &&
    draft.businessDate &&
    draft.year.trim() &&
    Number(draft.businessDate.slice(0, 4)) !== yearNumber
      ? text.dateYearConflict
      : "";
  // A stored amount with cents is not one a person may type, so only a changed one is checked
  const fundingError =
    draft.funding.trim() &&
    draft.funding !== start.funding &&
    !isRupiahAmount(draft.funding)
      ? fill(manualSubmissionText(locale).validation.mustBeAmount, {
          label: correctionLabels.funding,
        })
      : "";
  const clearedFields = [
    correction.businessDateField && start.businessDate && !draft.businessDate
      ? correction.businessDateField
      : "",
    supportsYear && start.year && !draft.year.trim() ? text.yearLabel : "",
    correction.family === "intellectual-property" &&
    start.registrationNumber &&
    !draft.registrationNumber.trim()
      ? text.registrationNumberLabel
      : "",
    correction.family === "intellectual-property" &&
    start.protection &&
    start.protection !== "unclassified" &&
    draft.protection === "unclassified"
      ? text.protectionLabel
      : "",
    correction.family === "publications" &&
    draft.publicationType === "journal_article" &&
    start.quartile &&
    !draft.quartile
      ? text.quartileLabel
      : "",
    ...contractTextFields.map((key) =>
      start[key] && !draft[key].trim() ? correctionLabels[key] : "",
    ),
  ].filter(Boolean);
  const clearError =
    clearedFields.length > 0
      ? fill(text.clearError, { fields: clearedFields.join(", ") })
      : "";
  const reasonError = draft.reason.trim() ? "" : text.reasonRequired;
  const isDirty = changes.length > 0 || draft.reason.trim() !== "";

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useNexusWorkspaceUnsavedChanges({
    confirmLabel: text.unsavedConfirm,
    description: text.unsavedDescription,
    isDirty,
    title: text.unsavedTitle,
  });

  function update<K extends keyof CorrectionDraft>(
    field: K,
    value: CorrectionDraft[K],
  ) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (
      isSending ||
      changes.length === 0 ||
      yearError ||
      dateYearConflict ||
      fundingError ||
      clearError ||
      reasonError
    ) {
      return;
    }
    setIsSending(true);
    setSendError("");
    const error = await onSubmit({
      changes,
      reason: draft.reason.trim(),
      values,
    });
    setIsSending(false);
    if (error) setSendError(error);
  }

  return (
    <form className={styles.targetForm} noValidate onSubmit={submit}>
      <NexusWorkspaceNotice>
        {fill(text.notice, { house: record.houseLabel })}
      </NexusWorkspaceNotice>

      {correction.businessDateField ? (
        <NexusWorkspaceFormField
          locale={locale}
          error={submitted ? dateYearConflict || undefined : undefined}
          hint={correction.businessDateNote ?? text.businessDateDefaultHint}
          id="monitoring-correction-date"
          label={correction.businessDateField}
          name="businessDate"
          onChange={(event) =>
            update("businessDate", event.currentTarget.value)
          }
          type="date"
          value={draft.businessDate}
          wide
        />
      ) : null}

      {supportsYear ? (
        <NexusWorkspaceFormField
          locale={locale}
          error={submitted ? yearError || undefined : undefined}
          hint={text.yearHint}
          id="monitoring-correction-year"
          label={text.yearLabel}
          min={String(MONITORING_CORRECTION_MIN_YEAR)}
          name="year"
          onChange={(event) => update("year", event.currentTarget.value)}
          type="number"
          value={draft.year}
        />
      ) : null}

      <NexusWorkspaceFormField
        locale={locale}
        hint={
          correction.businessDateField
            ? text.quarterHintWithDate
            : text.quarterHintOnly
        }
        id="monitoring-correction-quarter"
        label={text.reportedQuarterLabel}
        name="reportedQuarter"
        onChange={(event) =>
          update("reportedQuarter", event.currentTarget.value)
        }
        options={[
          { label: text.notMapped, value: "" },
          ...([1, 2, 3, 4] as const).map((quarter) => ({
            label: nexusQuarterLabels[quarter],
            value: String(quarter),
          })),
        ]}
        type="select"
        value={draft.reportedQuarter}
      />

      {correction.family === "publications" ? (
        <>
          <NexusWorkspaceFormField
            locale={locale}
            id="monitoring-correction-type"
            label={text.publicationTypeLabel}
            name="publicationType"
            onChange={(event) =>
              update("publicationType", event.currentTarget.value)
            }
            options={publicationTypes.map((type) => ({
              label: publicationsText(locale).types[type],
              value: type,
            }))}
            type="select"
            value={draft.publicationType}
          />
          {draft.publicationType === "journal_article" ? (
            <NexusWorkspaceFormField
              locale={locale}
              hint={text.quartileHint}
              id="monitoring-correction-quartile"
              label={text.quartileLabel}
              name="quartile"
              onChange={(event) =>
                update("quartile", event.currentTarget.value)
              }
              options={[
                { label: text.notRecorded, value: "" },
                ...["Q1", "Q2", "Q3", "Q4"].map((quartile) => ({
                  label: quartile,
                  value: quartile,
                })),
              ]}
              type="select"
              value={draft.quartile}
            />
          ) : null}
        </>
      ) : null}

      {correction.family === "intellectual-property" ? (
        <>
          <NexusWorkspaceFormField
            locale={locale}
            id="monitoring-correction-protection"
            label={text.protectionLabel}
            name="protection"
            onChange={(event) =>
              update("protection", event.currentTarget.value)
            }
            options={protections.map((protection) => ({
              label: intellectualPropertyText(locale).protections[protection],
              value: protection,
            }))}
            type="select"
            value={draft.protection}
          />
          <NexusWorkspaceFormField
            locale={locale}
            hint={text.registrationNumberHint}
            id="monitoring-correction-registration"
            label={text.registrationNumberLabel}
            name="registrationNumber"
            onChange={(event) =>
              update("registrationNumber", event.currentTarget.value)
            }
            type="text"
            value={draft.registrationNumber}
          />
        </>
      ) : null}

      {correction.family === "contracts"
        ? contractTextFields.map((key) => (
            <NexusWorkspaceFormField
              locale={locale}
              error={
                key === "funding" && submitted
                  ? fundingError || undefined
                  : undefined
              }
              hint={key === "funding" ? text.fundingHint : undefined}
              id={`monitoring-correction-${key}`}
              inputMode={key === "funding" ? "numeric" : undefined}
              key={key}
              label={correctionLabels[key]}
              name={key}
              onChange={(event) => update(key, event.currentTarget.value)}
              type="text"
              value={draft[key]}
            />
          ))
        : null}

      <fieldset className={styles.correctionCheckboxes}>
        <legend>{text.kmLinksLegend}</legend>
        {kmOptions.map((indicator) => (
          <label className={styles.correctionCheckbox} key={indicator.id}>
            <input
              checked={draft.kmIds.includes(indicator.id)}
              onChange={(event) => {
                const checked = event.currentTarget.checked;
                update(
                  "kmIds",
                  checked
                    ? [...draft.kmIds, indicator.id]
                    : draft.kmIds.filter((id) => id !== indicator.id),
                );
              }}
              type="checkbox"
            />
            <span>
              <strong>{indicator.id}</strong>{" "}
              {kmIndicatorLabel(indicator.id, locale)}
            </span>
          </label>
        ))}
      </fieldset>

      <NexusWorkspaceFormField
        locale={locale}
        error={submitted ? reasonError || undefined : undefined}
        hint={text.reasonHint}
        id="monitoring-correction-reason"
        label={text.reasonLabel}
        name="reason"
        onChange={(event) => update("reason", event.currentTarget.value)}
        required
        type="textarea"
        value={draft.reason}
        wide
      />

      {submitted && clearError ? (
        <NexusWorkspaceNotice tone="danger">{clearError}</NexusWorkspaceNotice>
      ) : null}

      {sendError ? (
        <NexusWorkspaceNotice tone="danger">{sendError}</NexusWorkspaceNotice>
      ) : null}

      {submitted && changes.length === 0 ? (
        <NexusWorkspaceNotice>{text.noChangesNotice}</NexusWorkspaceNotice>
      ) : null}

      <footer className={styles.formFooter}>
        <NexusWorkspaceButton
          disabled={isSending}
          onClick={onCancel}
          type="button"
        >
          {text.cancel}
        </NexusWorkspaceButton>
        <NexusWorkspaceButton disabled={isSending} tone="primary" type="submit">
          {isSending ? text.saving : text.submit}
        </NexusWorkspaceButton>
      </footer>
    </form>
  );
}
