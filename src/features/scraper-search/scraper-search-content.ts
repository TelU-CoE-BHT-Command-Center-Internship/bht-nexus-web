import type { AuditReviewRecord } from "@/features/audit-review/audit-review-content";
import type { AutomationJobStatus } from "@/features/automation-status/automation-status-types";
import type { CollectionMemberBinding } from "@/features/scraper-search/collection-identity";

export type CollectionSource = "scholar" | "sinta";

export type CollectionCandidate = Pick<
  AuditReviewRecord,
  | "candidateKind"
  | "category"
  | "categoryLabel"
  | "evidence"
  | "evaluationPeriodLabel"
  | "fields"
  | "id"
  | "kpiLinks"
  | "matches"
  | "memberId"
  | "memberPersonBinding"
  | "owner"
  | "primaryPerson"
  | "provenance"
  | "signal"
  | "subtitle"
  | "title"
  | "typeLabel"
>;

export type CollectionJob = {
  candidates: CollectionCandidate[];
  attempt?: number;
  failureReason?: string;
  fullName: string;
  id: string;
  memberBinding?: CollectionMemberBinding;
  /** Alias for the main profile (SINTA), used by review evidence and member matching. */
  profileUrl: string;
  /** Percent and step description while the job runs. */
  progress?: number;
  progressNote?: string;
  scholarUrl?: string;
  sintaUrl?: string;
  source: CollectionSource;
  sourceLabel: string;
  status: AutomationJobStatus;
  statusLabel: string;
  submittedAt: string;
  submittedAtLabel: string;
  /** Submitter; empty when the server has not stated it. */
  submittedBy?: string;
  submittedByActorId?: string;
};
