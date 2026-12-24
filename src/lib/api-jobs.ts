import { MAX_PAGE_SIZE } from "@configs/limits";
import { apiFetch, apiFetchPaginated, fetchAllPages } from "@/lib/api-client";

export type JobStatus =
  | "failed"
  | "failed_permanently"
  | "queued"
  | "retrying"
  | "running"
  | "succeeded";

export type JobSummary = {
  candidateCount: number | null;
  outcome: string | null;
  progressDetail: {
    done: number;
    etaSeconds: number | null;
    step: string;
    total: number;
  } | null;
  sources: Array<{
    message: string | null;
    source: string;
    status: string;
    workCount: number;
  }>;
};

export type JobRecord = {
  availableAt: string;
  createdAt: string;
  inputKind: string;
  inputValue: string;
  kind: string;
  leaseUntil: string | null;
  normalizedName: string | null;
  progress: number;
  progressMessage: string;
  publicId: string;
  retryCount: number;
  status: JobStatus;
  summary: JobSummary;
};

export type CreateJobInput = {
  kind?: string;
  memberPublicId?: string;
  name: string;
  scholarUrl: string;
  sintaUrl: string;
};

export function createJob(input: CreateJobInput): Promise<JobRecord> {
  return apiFetch("/jobs", {
    body: JSON.stringify(input),
    method: "POST",
  });
}

export function getJob(publicId: string): Promise<JobRecord> {
  return apiFetch(`/jobs/${encodeURIComponent(publicId)}`);
}

/** Reschedules a failed job. */
export function retryJob(publicId: string): Promise<JobRecord> {
  return apiFetch(`/jobs/${encodeURIComponent(publicId)}/retry`, {
    method: "POST",
  });
}

export function listJobs(
  params: { kind?: string; limit?: number; page?: number } = {},
): Promise<{ data: JobRecord[]; meta: { total: number } }> {
  const search = new URLSearchParams();
  if (params.kind !== undefined) search.set("kind", params.kind);
  if (params.limit !== undefined) search.set("limit", String(params.limit));
  if (params.page !== undefined) search.set("page", String(params.page));
  search.set("sortBy", "createdAt");
  search.set("sortOrder", "desc");
  return apiFetchPaginated(`/jobs?${search.toString()}`);
}

/** All jobs of one kind, newest first, read page by page. */
export function listAllJobs(kind: string): Promise<JobRecord[]> {
  return fetchAllPages((page) =>
    listJobs({ kind, limit: MAX_PAGE_SIZE, page }),
  );
}

export type JobReviewSyncResult = {
  createdCount: number;
  jobPublicId: string;
  reviewCases: Array<{ publicId: string; targetEntityType: string }>;
};

/** Creates review cases for the unreviewed candidates of a job. */
export function syncReviewCasesFromJob(
  publicId: string,
): Promise<JobReviewSyncResult> {
  return apiFetch(
    `/reviews/cases/sync-from-job/${encodeURIComponent(publicId)}`,
    { method: "POST" },
  );
}

export type JobAttemptRecord = {
  completedAt: string | null;
  createdAt: string;
  errorMessage: string | null;
  publicId: string;
  requestUrl: string | null;
  source: string;
  status: string;
};

export function listJobAttempts(
  publicId: string,
): Promise<{ data: JobAttemptRecord[]; meta: { total: number } }> {
  return apiFetchPaginated(
    `/jobs/${encodeURIComponent(publicId)}/attempts?limit=50`,
  );
}
