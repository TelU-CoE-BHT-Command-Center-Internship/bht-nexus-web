import { API_BASE_URL } from "@configs/api";
import { ApiRequestError, apiFetch } from "@/lib/api-client";

/** Manual submission as the server receives it. */
export type ManualSubmissionInput = {
  domain:
    | "academic"
    | "activity"
    | "contract"
    | "intellectual-property"
    | "publication";
  evaluationPeriod?: string;
  evidenceUrl?: string;
  note?: string;
  recordType: string;
  values: Record<string, string>;
};

/** Receipt of a submission that entered the Review queue. */
export type ManualSubmissionReceipt = {
  domain: string;
  publicId: string;
  receiptNumber: string;
  recordType: string;
  reviewCasePublicId: string;
  status: string;
  submittedAt: string;
};

/** The user's own submission form draft, one per domain. */
export type ManualSubmissionDraft = {
  domain: ManualSubmissionInput["domain"];
  updatedAt: string;
  values: Record<string, string>;
};

export type ManualSubmissionRevision = {
  publicId: string;
  receiptNumber: string;
  recordType: string;
  title: string;
  evaluationPeriod: string | null;
  values: Record<string, unknown>;
  evidenceUrl: string | null;
  note: string | null;
  reason: string | null;
};

export async function listManualSubmissionRevisions(
  domain: ManualSubmissionInput["domain"],
): Promise<ManualSubmissionRevision[]> {
  try {
    const result = await apiFetch<{ revisions: ManualSubmissionRevision[] }>(
      `/submissions/revisions/${domain}`,
    );
    return result.revisions;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return [];
    throw error;
  }
}

export async function reviseManualSubmission(
  publicId: string,
  input: Pick<
    ManualSubmissionInput,
    "evaluationPeriod" | "evidenceUrl" | "note" | "values"
  >,
): Promise<void> {
  await apiFetch(`/submissions/${encodeURIComponent(publicId)}`, {
    body: JSON.stringify(input),
    method: "PATCH",
  });
}

export async function getManualSubmissionDraft(
  domain: ManualSubmissionInput["domain"],
): Promise<ManualSubmissionDraft | null> {
  try {
    const result = await apiFetch<{ draft: ManualSubmissionDraft | null }>(
      `/submissions/drafts/${domain}`,
    );
    return result.draft;
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) return null;
    throw error;
  }
}

export function saveManualSubmissionDraft(
  domain: ManualSubmissionInput["domain"],
  values: Record<string, string>,
): Promise<ManualSubmissionDraft> {
  return apiFetch(`/submissions/drafts/${domain}`, {
    body: JSON.stringify({ values }),
    method: "PUT",
  });
}

export async function deleteManualSubmissionDraft(
  domain: ManualSubmissionInput["domain"],
): Promise<void> {
  await apiFetch(`/submissions/drafts/${domain}`, { method: "DELETE" });
}

export function submitManualSubmission(
  input: ManualSubmissionInput,
): Promise<ManualSubmissionReceipt> {
  return apiFetch("/submissions/manual", {
    body: JSON.stringify(input),
    method: "POST",
  });
}

export type SpreadsheetPreviewRow = {
  duplicates: { matchReason: { en: string; id: string }; title: string }[];
  errors: string[];
  evaluationPeriod?: string;
  evidenceUrl?: string;
  note?: string;
  recordType: string;
  rowNumber: number;
  status: "duplicate" | "invalid" | "valid";
  title: string;
  values: Record<string, string>;
};

export type SpreadsheetImportPreview = {
  domain: ManualSubmissionInput["domain"];
  duplicateCount: number;
  errorCount: number;
  errorCsv: string;
  fileName: string;
  rows: SpreadsheetPreviewRow[];
  totalRows: number;
  validCount: number;
};

export type SpreadsheetConfirmResponse = {
  receipts: ManualSubmissionReceipt[];
  submittedCount: number;
};

export function previewSpreadsheetImport(
  domain: ManualSubmissionInput["domain"],
  file: File,
): Promise<SpreadsheetImportPreview> {
  const form = new FormData();
  form.append("domain", domain);
  form.append("file", file);
  return apiFetch<SpreadsheetImportPreview>("/submissions/import/preview", {
    body: form,
    method: "POST",
  });
}

/** A plain link: the browser saves the file and sends the session cookie itself. */
export function importTemplateHref(
  domain: ManualSubmissionInput["domain"],
): string {
  return `${API_BASE_URL}/submissions/import/template?domain=${domain}`;
}

export function confirmSpreadsheetImport(
  domain: ManualSubmissionInput["domain"],
  items: Omit<ManualSubmissionInput, "domain">[],
): Promise<SpreadsheetConfirmResponse> {
  return apiFetch<SpreadsheetConfirmResponse>("/submissions/import/confirm", {
    body: JSON.stringify({ domain, items }),
    method: "POST",
  });
}
