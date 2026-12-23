"use client";

import Link from "next/link";
import { type ChangeEvent, useState } from "react";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import {
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableBadge,
} from "@/components/workspace/workspace-records";
import { fill } from "@/i18n/fill";
import { workspaceHref } from "@/i18n/nexus-routes";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import {
  confirmSpreadsheetImport,
  importTemplateHref,
  type ManualSubmissionInput,
  previewSpreadsheetImport,
  type SpreadsheetConfirmResponse,
  type SpreadsheetImportPreview,
} from "@/lib/api-submissions";
import { manualSubmissionText } from "@/shared/review-session/manual-submission-text";
import styles from "./manual-submission.module.css";

export function SpreadsheetImportPanel({
  domain,
  noun,
}: {
  domain: ManualSubmissionInput["domain"];
  noun: string;
}) {
  const locale = useLocale();
  const formText = manualSubmissionText(locale);
  const copy = formText.spreadsheetImport;
  const subtypes: Record<string, { label: string }> = formText.subtypes;
  const [preview, setPreview] = useState<SpreadsheetImportPreview | null>(null);
  const [confirmResult, setConfirmResult] =
    useState<SpreadsheetConfirmResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError(undefined);
    setConfirmResult(null);
    try {
      const result = await previewSpreadsheetImport(domain, file);
      setPreview(result);
    } catch (err: unknown) {
      setPreview(null);
      setError(apiErrorMessage(err, copy.parseErrorFallback, locale));
    } finally {
      setLoading(false);
      event.target.value = "";
    }
  }

  function handleDownloadErrorCsv() {
    if (!preview?.errorCsv) return;
    const blob = new Blob([preview.errorCsv], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `import-errors-${domain}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function handleConfirmValidRows() {
    if (!preview) return;
    const validRows = preview.rows.filter((row) => row.status === "valid");
    if (validRows.length === 0) return;

    setSubmitting(true);
    setError(undefined);
    try {
      const result = await confirmSpreadsheetImport(
        domain,
        validRows.map((row) => ({
          recordType: row.recordType,
          evaluationPeriod: row.evaluationPeriod,
          evidenceUrl: row.evidenceUrl,
          note: row.note,
          values: row.values,
        })),
      );
      setConfirmResult(result);
      setPreview(null);
    } catch (err: unknown) {
      setError(apiErrorMessage(err, copy.confirmErrorFallback, locale));
    } finally {
      setSubmitting(false);
    }
  }

  function typeCell(recordType: string, period?: string) {
    const label = subtypes[recordType]?.label ?? recordType;
    return period ? `${label} (${period})` : label;
  }

  return (
    <div className={styles.importPanel}>
      <p className={styles.importIntro}>
        {fill(copy.intro, { noun: noun.toLowerCase() })}
      </p>

      <div className={styles.importActions}>
        <a
          className={styles.templateLink}
          download
          href={importTemplateHref(domain)}
        >
          {copy.downloadTemplate}
        </a>
        <label className={styles.uploadTrigger} data-busy={loading}>
          <input
            accept=".xlsx,.csv"
            className={styles.hiddenFileInput}
            disabled={loading || submitting}
            onChange={handleFileChange}
            type="file"
          />
          {loading ? copy.readingFile : copy.chooseFile}
        </label>

        {preview && preview.errorCsv.length > 0 ? (
          <NexusWorkspaceButton
            onClick={handleDownloadErrorCsv}
            tone="secondary"
            type="button"
          >
            {copy.downloadErrorCsv}
          </NexusWorkspaceButton>
        ) : null}

        {preview && preview.validCount > 0 ? (
          <NexusWorkspaceButton
            disabled={submitting}
            onClick={handleConfirmValidRows}
            type="button"
          >
            {submitting
              ? copy.submittingRows
              : fill(copy.submitValidRows, { count: preview.validCount })}
          </NexusWorkspaceButton>
        ) : null}
      </div>

      {error ? (
        <NexusWorkspaceNotice tone="danger">{error}</NexusWorkspaceNotice>
      ) : null}

      {confirmResult ? (
        <NexusWorkspaceNotice tone="success">
          {fill(copy.successMessage, { count: confirmResult.submittedCount })}{" "}
          <Link href={workspaceHref(locale, "reviews")}>
            {copy.openReviewQueue}
          </Link>
        </NexusWorkspaceNotice>
      ) : null}

      {preview ? (
        <div className={styles.importPreviewStack}>
          <NexusWorkspaceNotice
            tone={preview.validCount > 0 ? "info" : "danger"}
          >
            {fill(copy.summaryLine, {
              duplicate: preview.duplicateCount,
              error: preview.errorCount,
              fileName: preview.fileName,
              total: preview.totalRows,
              valid: preview.validCount,
            })}
          </NexusWorkspaceNotice>

          <NexusWorkspaceRecordTable
            caption={copy.tableCaption}
            columns={[
              { id: "row", label: copy.columns.row },
              { id: "title", label: copy.columns.title, primary: true },
              { id: "type", label: copy.columns.type },
              { id: "status", label: copy.columns.status },
              { id: "notes", label: copy.columns.notes },
            ]}
            empty={null}
            locale={locale}
            pagination={null}
            rows={preview.rows.map((row) => ({
              id: `row-${row.rowNumber}`,
              cells: {
                row: String(row.rowNumber),
                title: row.title || copy.untitledRow,
                type: typeCell(row.recordType, row.evaluationPeriod),
                status: (
                  <NexusWorkspaceTableBadge
                    tone={
                      row.status === "valid"
                        ? "success"
                        : row.status === "duplicate"
                          ? "waiting"
                          : "danger"
                    }
                  >
                    {copy.statuses[row.status]}
                  </NexusWorkspaceTableBadge>
                ),
                notes:
                  [
                    ...row.errors,
                    ...row.duplicates.map((d) =>
                      locale === "en" ? d.matchReason.en : d.matchReason.id,
                    ),
                  ].join("; ") || "-",
              },
              mobile: (
                <div>
                  <strong>
                    #{row.rowNumber} · {row.title || "-"}
                  </strong>
                  <p>{row.errors.join("; ") || copy.statuses[row.status]}</p>
                </div>
              ),
            }))}
          />
        </div>
      ) : null}
    </div>
  );
}
