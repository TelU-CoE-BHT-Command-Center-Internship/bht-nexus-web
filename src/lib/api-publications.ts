import { apiFetch, apiFetchPaginated, fetchAllPages } from "@/lib/api-client";

export type WorkType =
  | "book"
  | "book_chapter"
  | "conference_paper"
  | "journal_article"
  | "other"
  | "patent";

export type Quartile = "Q1" | "Q2" | "Q3" | "Q4";

export type PublicationAuthorEntry = {
  authorNameRaw: string;
  authorOrder: number;
  memberPublicId: string | null;
};

/**
 * Approved answer for a field that has no value. The reason is null for a role that may not read
 * the review.
 */
export type FieldResolutions = Record<
  string,
  { reason: string | null; status: "not-applicable" | "not-available" }
>;

export type PublicationSummary = {
  /** Absent from a server older than the names in the lists. */
  authors?: PublicationAuthorEntry[];
  citationCount: number;
  createdAt: string;
  /** Last update time, including completions and corrections. */
  updatedAt?: string;
  doi: string | null;
  evidenceUrl?: string | null;
  /** Absent from a server older than the answers on the record. */
  fieldResolutions?: FieldResolutions;
  kmIndicators?: string[];
  publicId: string;
  publishedOn?: string | null;
  quartile: Quartile | null;
  reportedQuarter?: 1 | 2 | 3 | 4 | null;
  sjr: number | null;
  /** Absent from a server older than the source list. */
  sources?: { capturedAt: string; source: string; sourceUrl: string | null }[];
  title: string;
  venue: string | null;
  workType: WorkType;
  year: number;
};

export type PublicationDetail = PublicationSummary & {
  issnL: string | null;
};

export type ListPublicationsParams = {
  divisionPublicId?: string;
  dateFrom?: string;
  dateTo?: string;
  kmIndicator?: string;
  limit?: number;
  memberPublicId?: string;
  page?: number;
  quartile?: Quartile;
  search?: string;
  sortBy?: "citationCount" | "createdAt" | "title" | "year";
  sortOrder?: "asc" | "desc";
  workType?: WorkType;
  year?: number;
};

function buildQuery(params: Record<string, unknown>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query === "" ? "" : `?${query}`;
}

export function listPublications(
  params: ListPublicationsParams = {},
): Promise<{ data: PublicationSummary[]; meta: { total: number } }> {
  return apiFetchPaginated(`/publications${buildQuery(params)}`);
}

/**
 * All official publications matching the server filter, read page by page as far as the server
 * allows so the page's filters and summary stay complete.
 */
export function listAllPublications(
  params: Pick<
    ListPublicationsParams,
    "divisionPublicId" | "memberPublicId"
  > = {},
): Promise<PublicationSummary[]> {
  return fetchAllPages((page) =>
    listPublications({
      ...params,
      limit: 100,
      page,
      sortBy: "year",
      sortOrder: "desc",
    }),
  );
}

export function getPublication(publicId: string): Promise<PublicationDetail> {
  return apiFetch(`/publications/${encodeURIComponent(publicId)}`);
}

export type CompletionProposalItem = {
  reason?: string;
  status: "not-applicable" | "not-available" | "provided";
  value: string;
};

export function requestPublicationCompletion(
  publicId: string,
  body: { note?: string; proposals: Record<string, CompletionProposalItem> },
): Promise<{ reviewCasePublicId: string; status: string }> {
  return apiFetch(
    `/publications/${encodeURIComponent(publicId)}/completion-request`,
    { body: JSON.stringify(body), method: "POST" },
  );
}
