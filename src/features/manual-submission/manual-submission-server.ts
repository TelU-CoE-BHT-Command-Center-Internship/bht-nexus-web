import { formatAuditTimestamp } from "@/components/workspace/workspace-format";
import type { AuditReviewRecord } from "@/features/audit-review/audit-review-content";
import {
  createManualSubmissionReviewRecord,
  type ManualSubmissionDomain,
  type ManualSubmissionValues,
  manualSubtype,
} from "@/features/manual-submission/manual-submission-model";
import { manualSubmissionText } from "@/features/manual-submission/manual-submission-text";
import type { NexusReviewActor } from "@/features/review-session/review-session";
import type { Locale } from "@/i18n/locales";
import { ApiRequestError } from "@/lib/api-client";
import { submitManualSubmission } from "@/lib/api-submissions";
import { workspaceHref } from "@/lib/nexus-routes";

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
  reviewHref: string;
};

export async function submitNexusManualSubmission({
  actor,
  domain,
  locale = "id",
  values,
}: {
  actor: NexusReviewActor;
  domain: ManualSubmissionDomain;
  locale?: Locale;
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
  const recordValues = Object.fromEntries(
    Object.entries(values).flatMap(([key, value]) => {
      const trimmed = value.trim();
      return envelopeKeys.has(key) || trimmed === "" ? [] : [[key, trimmed]];
    }),
  );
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
