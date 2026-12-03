import { apiFetch } from "@/lib/api-client";

/** Official Data home that serves the record trail, per its API address. */
export type RecordTrailHouse =
  | "academics"
  | "activities"
  | "contracts-proposals"
  | "intellectual-properties"
  | "publications";

export type RecordTrailSource = {
  capturedAt: string;
  reference: string | null;
  reviewCasePublicId: string;
  /** Candidate origin: `manual`, `sinta`, `google_scholar` or another origin. */
  source: string;
  sourceUrl: string | null;
};

export type RecordTrailDecision = {
  decidedAt: string;
  decision: "approve" | "reject" | "request_revision";
  /** `promotion` forms or links a record; `completion` completes it. */
  purpose: "completion" | "promotion";
  reason: string | null;
  reviewCasePublicId: string;
  reviewerName: string;
};

/** Direct correction by an officer; `changes` uses the server correction keys. */
export type RecordTrailCorrection = {
  changes: Record<string, string>;
  correctedAt: string;
  correctionPublicId: string;
  correctorName: string;
  reason: string;
};

export type RecordTrail = {
  /** Newest first. */
  corrections: RecordTrailCorrection[];
  /** Newest first. */
  decisions: RecordTrailDecision[];
  sources: RecordTrailSource[];
};

/** Forming sources, review decisions and direct corrections of one official record. */
export function getRecordTrail(
  house: RecordTrailHouse,
  publicId: string,
): Promise<RecordTrail> {
  return apiFetch(`/${house}/${encodeURIComponent(publicId)}/trail`);
}
