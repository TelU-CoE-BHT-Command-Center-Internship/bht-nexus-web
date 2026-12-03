import { apiFetch, apiFetchPaginated } from "@/lib/api-client";

export type ReviewCandidateType =
  | "rag_extraction_candidate"
  | "staging_candidate";

export type ReviewCaseStatus =
  | "approved"
  | "needs_revision"
  | "pending"
  | "rejected";

export type ReviewDecisionKind = "approve" | "reject" | "request_revision";

export type ReviewCaseRecord = {
  candidateType: ReviewCandidateType;
  createdAt: string;
  /** Candidate content; enough for a queue row without reading the detail. */
  payload?: Record<string, unknown>;
  publicId: string;
  status: ReviewCaseStatus;
  targetEntityType: string;
};

export type ReviewCaseEdit = {
  changedFields: string[];
  editedAt: string;
  editedByPublicId: string;
  nextValueJson: Record<string, unknown>;
  previousValueJson: Record<string, unknown>;
  publicId: string;
  /** Evidence note behind a correction; empty on older versions. */
  reason: string | null;
};

export type ReviewKmResolution = {
  indicators: string[];
  status: "changed" | "confirmed" | "removed" | "undetermined";
};

export type ReviewCaseDecisionEntry = {
  decidedAt: string;
  decidedByPublicId: string;
  decision: ReviewDecisionKind;
  /** Reviewer's KM indicator decision; null on a decision without a KM choice. */
  kmResolution?: ReviewKmResolution | null;
  publicId: string;
  reason: string | null;
};

/**
 * Readiness of the candidate to become an official record, with the system's KM indicator
 * suggestion.
 */
export type ReviewCasePromotionPreview = {
  promotable: boolean;
  reason: string | null;
  systemKmIndicators: string[] | null;
};

export type ReviewCaseDetail = {
  candidateType: ReviewCandidateType;
  decisions: ReviewCaseDecisionEntry[];
  duplicateOfPublicId?: string;
  edits: ReviewCaseEdit[];
  payload: Record<string, unknown>;
  promotion?: ReviewCasePromotionPreview | null;
  publicId: string;
  status: ReviewCaseStatus;
  /** Official record formed, linked or completed by this case. */
  targetEntityPublicId?: string | null;
};

export type ReviewPromotionResult = {
  created: boolean;
  targetEntityPublicId: string;
  targetEntityType: string;
} | null;

export type ReviewDecisionResult = {
  decidedAt: string;
  decision: ReviewDecisionKind;
  /** Official record formed or linked; null when there is no promotion. */
  promotion?: ReviewPromotionResult;
  publicId: string;
  reason: string | null;
  reviewCaseStatus: ReviewCaseStatus;
};

export type ReviewComparisonMatch = {
  identifier: string | null;
  matchFields: string[];
  publicId: string;
  similarity: number;
  targetEntityType: string;
  title: string;
};

export type ReviewComparison = {
  candidate: {
    authors: string[] | null;
    identifier: string | null;
    title: string;
    year: number | null;
  };
  matches: ReviewComparisonMatch[];
  reviewCasePublicId: string;
};

export function listReviewCases(
  params: {
    candidateType?: ReviewCandidateType;
    limit?: number;
    page?: number;
    status?: ReviewCaseStatus;
  } = {},
): Promise<{ data: ReviewCaseRecord[]; meta: { total: number } }> {
  const search = new URLSearchParams();
  if (params.limit !== undefined) search.set("limit", String(params.limit));
  if (params.page !== undefined) search.set("page", String(params.page));
  if (params.status !== undefined) search.set("status", params.status);
  if (params.candidateType !== undefined) {
    search.set("candidateType", params.candidateType);
  }
  return apiFetchPaginated(`/reviews/cases?${search.toString()}`);
}

/**
 * All review cases in one status, read page by page. The server uses the pending status when none
 * is sent, so the status is always stated.
 */
export async function listAllReviewCases(
  status: ReviewCaseStatus,
): Promise<ReviewCaseRecord[]> {
  const cases: ReviewCaseRecord[] = [];
  for (let page = 1; ; page += 1) {
    const result = await listReviewCases({ limit: 100, page, status });
    cases.push(...result.data);
    if (result.data.length === 0 || cases.length >= result.meta.total) {
      return cases;
    }
  }
}

export function getReviewCase(publicId: string): Promise<ReviewCaseDetail> {
  return apiFetch(`/reviews/cases/${encodeURIComponent(publicId)}`);
}

/** Official records similar to the candidate, by DOI or title. */
export function getReviewComparison(
  publicId: string,
): Promise<ReviewComparison> {
  return apiFetch(`/reviews/cases/${encodeURIComponent(publicId)}/comparison`);
}

/**
 * Reviewer's decision. `linkTargetPublicId` links a publication candidate to the official record
 * the reviewer chose instead of creating a new one.
 */
export function decideReviewCase(
  publicId: string,
  input: {
    decision: ReviewDecisionKind;
    kmResolution?: ReviewKmResolution;
    linkTargetPublicId?: string;
    reason?: string;
  },
): Promise<ReviewDecisionResult> {
  return apiFetch(`/reviews/cases/${encodeURIComponent(publicId)}/decision`, {
    body: JSON.stringify(input),
    method: "POST",
  });
}

export function submitReviewEdit(
  publicId: string,
  fieldChanges: Record<string, unknown>,
  reason: string,
): Promise<ReviewCaseDetail> {
  return apiFetch(`/reviews/cases/${encodeURIComponent(publicId)}/candidate`, {
    body: JSON.stringify({ fieldChanges, reason }),
    method: "PATCH",
  });
}

export function restoreReviewCandidate(
  publicId: string,
): Promise<ReviewCaseDetail> {
  return apiFetch(`/reviews/cases/${encodeURIComponent(publicId)}/restore`, {
    method: "POST",
  });
}
