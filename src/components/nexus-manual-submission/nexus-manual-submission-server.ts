import type { AuditReviewRecord } from "@/components/nexus-audit-review/nexus-audit-review-content";
import {
  createManualSubmissionReviewRecord,
  type ManualSubmissionDomain,
  type ManualSubmissionValues,
  manualSubtype,
} from "@/components/nexus-manual-submission/nexus-manual-submission-model";
import type { NexusReviewActor } from "@/components/nexus-review-session/nexus-review-session";
import { formatAuditTimestamp } from "@/components/nexus-workspace-ui/nexus-workspace-format";
import { ApiRequestError } from "@/lib/api-client";
import { submitManualSubmission } from "@/lib/api-submissions";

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
  values,
}: {
  actor: NexusReviewActor;
  domain: ManualSubmissionDomain;
  values: ManualSubmissionValues;
}): Promise<NexusManualSubmissionResult> {
  const summary = createManualSubmissionReviewRecord({
    actor,
    comparisonCandidates: [],
    domain,
    id: "",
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
    manualSubtype(domain, values.recordType)?.titleRequired === false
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
      discoveredAtLabel: formatAuditTimestamp(receipt.submittedAt),
      id: receipt.receiptNumber,
    },
    reviewHref: `/nexus/tinjauan?record=${encodeURIComponent(receipt.reviewCasePublicId)}`,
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
