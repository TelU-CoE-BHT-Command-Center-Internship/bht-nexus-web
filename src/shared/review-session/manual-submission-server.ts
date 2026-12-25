import { formatAuditTimestamp } from "@/components/workspace/workspace-format";
import type { Locale } from "@/i18n/locales";
import { workspaceHref } from "@/i18n/nexus-routes";
import { ApiRequestError } from "@/lib/api-client";
import {
  type ManualSubmissionRevision,
  reviseManualSubmission,
  submitManualSubmission,
} from "@/lib/api-submissions";
import type { AuditReviewRecord } from "@/shared/review-session/audit-review-content";
import {
  createEmptyManualSubmissionValues,
  createManualSubmissionReviewRecord,
  type ManualSubmissionDomain,
  type ManualSubmissionValues,
  manualSubtype,
} from "@/shared/review-session/manual-submission-model";
import { manualSubmissionText } from "@/shared/review-session/manual-submission-text";
import type { NexusReviewActor } from "@/shared/review-session/review-session";

/**
 * Sender of manual submissions to the server. Form input is sent as it is; the server builds the
 * candidate and the Review case and answers with the receipt.
 */

/** Data types whose submissions the server accepts into the Review queue. */
const serverSubmissionDomains: ReadonlySet<ManualSubmissionDomain> = new Set([
  "academic",
  "activity",
  "contract",
  "intellectual-property",
  "publication",
]);

export function manualSubmissionAvailable(domain: ManualSubmissionDomain) {
  return serverSubmissionDomains.has(domain);
}

/** Fields sent in the submission body, not inside the record fields. */
const envelopeKeys = new Set([
  "evaluationPeriod",
  "evidenceUrl",
  "note",
  "recordType",
]);

export type NexusManualSubmissionResult = {
  /** Submission summary for the receipt page. */
  record: AuditReviewRecord;
  /** Review case created from this submission. */
  reviewHref?: string;
};

export function manualSubmissionRevisionValues(
  revision: ManualSubmissionRevision,
): ManualSubmissionValues {
  const values = createEmptyManualSubmissionValues();
  for (const [key, value] of Object.entries(revision.values)) {
    if (typeof value === "string" || typeof value === "number") {
      values[key] = String(value);
    } else if (
      Array.isArray(value) &&
      value.every((item) => typeof item === "string")
    ) {
      values[key] = value.join("; ");
    }
  }
  return {
    ...values,
    recordType: revision.recordType,
    evaluationPeriod: revision.evaluationPeriod ?? values.evaluationPeriod,
    evidenceUrl: revision.evidenceUrl ?? "",
    note: revision.note ?? "",
  };
}

export async function submitNexusManualSubmission({
  actor,
  domain,
  locale,
  revision,
  values,
}: {
  actor: NexusReviewActor;
  domain: ManualSubmissionDomain;
  locale: Locale;
  revision?: ManualSubmissionRevision;
  values: ManualSubmissionValues;
}): Promise<NexusManualSubmissionResult> {
  const text = manualSubmissionText(locale);
  const summary = createManualSubmissionReviewRecord({
    actor,
    comparisonCandidates: [],
    domain,
    id: "",
    locale,
    text,
    values,
  });
  const previous = revision && manualSubmissionRevisionValues(revision);
  const recordValues = Object.fromEntries(
    Object.entries(values).flatMap(([key, value]) => {
      const trimmed = value.trim();
      const unchanged = previous
        ? trimmed === (previous[key]?.trim() ?? "")
        : trimmed === "";
      return envelopeKeys.has(key) || unchanged ? [] : [[key, trimmed]];
    }),
  );
  if (revision) {
    const evidenceUrl = summary.evidence[0]?.href ?? "";
    const note = values.note.trim();
    const evaluationPeriod = values.evaluationPeriod.trim();
    await reviseManualSubmission(revision.publicId, {
      evaluationPeriod:
        evaluationPeriod === revision.evaluationPeriod
          ? undefined
          : evaluationPeriod,
      values: recordValues,
      evidenceUrl:
        evidenceUrl === (revision.evidenceUrl ?? "") ? undefined : evidenceUrl,
      note: note === (revision.note ?? "") ? undefined : note,
    });
    return { record: { ...summary, id: revision.receiptNumber } };
  }
  /*
   * A record type without a title field uses the same display title the submitter sees, so the
   * candidate is recognisable in the queue.
   */
  if (
    !recordValues.title &&
    manualSubtype(text, domain, values.recordType)?.titleRequired === false
  ) {
    recordValues.title = summary.title;
  }

  const receipt = await submitManualSubmission({
    domain,
    evaluationPeriod: values.evaluationPeriod.trim(),
    evidenceUrl: summary.evidence[0]?.href,
    note: values.note.trim() || undefined,
    recordType: values.recordType,
    values: recordValues,
  });

  return {
    record: {
      ...summary,
      discoveredAt: receipt.submittedAt,
      discoveredAtLabel: formatAuditTimestamp(receipt.submittedAt, locale),
      id: receipt.receiptNumber,
    },
    reviewHref: `${workspaceHref(locale, "reviews")}?record=${encodeURIComponent(receipt.reviewCasePublicId)}`,
  };
}

/** Per-field errors from the server validation answer, if any. */
export function manualSubmissionFieldErrors(
  error: unknown,
): Record<string, string> {
  if (!(error instanceof ApiRequestError)) return {};
  const details = error.errors;
  const fields =
    typeof details === "object" && details !== null && "errors" in details
      ? (details as { errors: unknown }).errors
      : details;
  if (typeof fields !== "object" || fields === null) return {};
  return Object.fromEntries(
    Object.entries(fields).flatMap(([key, message]) =>
      typeof message === "string" ? [[key, message]] : [],
    ),
  );
}
