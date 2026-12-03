import type { NexusKmIndicator } from "@data/content/nexus-km-indicators";
import type { MetadataCompletionResolutions } from "@/components/nexus-metadata-completion/nexus-metadata-completion-model";

export type AuditReviewStatus = "completed" | "needs_fix" | "waiting";

export type AuditReviewCategory =
  | "academic_hr"
  | "activity_governance"
  | "community_service"
  | "innovation_ip"
  | "publication_conference"
  | "research_business";

export type AuditReviewSource = "document" | "manual" | "scholar" | "sinta";

export type AuditCandidateKind =
  | "metadata_completion"
  | "new_record"
  | "record_update";

export type AuditDecisionKind =
  | "approved_completion"
  | "approved_new"
  | "approved_update"
  | "changes_requested"
  | "merged"
  | "rejected";

export type AuditMatchingStatus =
  | "current"
  | "not_required"
  | "pending"
  | "stale";

export type AuditComparisonStatus =
  | "different"
  | "missing"
  | "same"
  | "similar";

export type AuditReviewField = {
  id: string;
  input?: {
    choices?: Array<{ label: string; value: string }>;
    min?: string;
    required?: boolean;
    type: "date" | "number" | "select" | "text" | "textarea" | "url";
  };
  label: string;
  /** Machine value for a correction control when the label differs. */
  rawValue?: string;
  value: string;
};

export type AuditReviewEvidence = {
  href?: string;
  id: string;
  label: string;
  reference: string;
  sourceLabel: string;
};

export type AuditReviewHistory = {
  actor: string;
  actorId?: string;
  changes?: Array<{
    after: string;
    before: string;
    fieldId: string;
  }>;
  decisionKind?: AuditDecisionKind;
  fieldIds?: string[];
  id: string;
  kind?: "correction_submitted" | "decision" | "submitted";
  label: string;
  note?: string;
  /** Machine instant for integration and audit ordering. */
  occurredAt: string;
  /** The reviewer decides a submission they made themselves. */
  selfReview?: true;
  targetRecordId?: string;
  version?: number;
};

export type AuditReviewDecision = {
  actor: string;
  actorId?: string;
  /** Effect of the decision on the Official Data, as the server answers. */
  appliedNote?: string;
  kind: AuditDecisionKind;
  kpiResolution?: AuditKpiResolution;
  memberPersonBinding?: AuditMemberPersonBinding;
  personMappings?: AuditPersonMapping[];
  label: string;
  note: string;
  /** Machine instant; the WIB format is only made when rendering. */
  occurredAt: string;
  /** The reviewer decides a submission they made themselves. */
  selfReview?: true;
  /** Official record chosen by the reviewer for merge, update or completion. */
  targetRecordId?: string;
  targetPersonId?: string;
};

export type AuditFixRequest = {
  assigneeActorId?: string;
  assigneeLabel?: string;
  fieldIds: string[];
  reason: string;
};

export type AuditOfficialMatch = {
  comparisons: Array<{
    candidateValue: string;
    fieldId: string;
    label: string;
    officialValue: string;
    status: AuditComparisonStatus;
    statusLabel: string;
  }>;
  id: string;
  people?: AuditOfficialPerson[];
  score: number;
  title: string;
  verdict: "possible" | "same_identifier" | "strong";
  verdictLabel: string;
};

/**
 * Person on an official record that can be chosen when linking a candidate to an existing record.
 * `id` identifies the person; the name is only for display.
 */
export type AuditOfficialPerson = {
  fieldId: string;
  id: string;
  memberId?: string;
  name: string;
};

/**
 * Member-to-person relation carried by the candidate. It names a specific field and person so
 * `memberId` is never attached to a whole multi-person record.
 */
export type AuditMemberPersonBinding = {
  fieldId: string;
  memberId: string;
  memberName: string;
  personId: string;
  personName: string;
  sourcePersonId?: string;
};

/**
 * Mapping between a person on the candidate and a person on the official record. `new` is stored
 * explicitly so the backend need not guess whether the mapping is unfilled.
 */
export type AuditPersonMapping = {
  candidatePersonId: string;
  fieldId: string;
  resolution: "existing" | "new";
  targetPersonId?: string;
};

export type AuditKpiLink = {
  evidenceRule: string;
  indicator: NexusKmIndicator;
};

export type AuditKpiResolution = {
  indicatorIds: NexusKmIndicator["id"][];
  status: "changed" | "confirmed" | "removed" | "undetermined";
};

export type AuditReviewProvenance = {
  attempt?: number;
  fingerprint?: string;
  jobId?: string;
  parser?: string;
  retrievedAt?: string;
  sourceKey?: string;
};

export type AuditReviewSignal = {
  primary: string;
  secondary: string;
  tone: "danger" | "info" | "neutral" | "success" | "waiting";
};

export type AuditReviewRecord = {
  candidateKind: AuditCandidateKind;
  category: AuditReviewCategory;
  categoryLabel: string;
  completionResolutions?: MetadataCompletionResolutions;
  decision?: AuditReviewDecision;
  discoveredAt: string;
  discoveredAtLabel: string;
  evidence: AuditReviewEvidence[];
  fields: AuditReviewField[];
  fixRequest?: AuditFixRequest;
  history: AuditReviewHistory[];
  id: string;
  kpiLinks: AuditKpiLink[];
  /** KM link generated by the system that is not yet the submitter's final choice. */
  kpiLinksSuggested?: boolean;
  /** Server reason why the candidate cannot become an official record yet. */
  promotionBlockedReason?: string;
  /**
   * Structured payload of the manual form; the promotion adapter uses it without reading UI labels
   * again.
   */
  manualSubmission?: {
    comparisonCandidates?: Array<{
      id: string;
      identifiers?: string[];
      people?: AuditOfficialPerson[];
      recordType?: string;
      subtitle?: string;
      title: string;
      year?: number;
    }>;
    domain:
      | "academic"
      | "activity"
      | "contract"
      | "intellectual-property"
      | "publication";
    recordType: string;
    values: Record<string, string>;
  };
  /** Candidate version the matching service used for this result. */
  matchingVersion?: number;
  matchingStatus?: AuditMatchingStatus;
  matches: AuditOfficialMatch[];
  owner: string;
  /** KM evaluation period; empty when the source does not set one. */
  evaluationPeriodLabel?: string;
  /** Canonical member ID; never derived from the name text alone. */
  memberId?: string;
  /** Specific person on the candidate who explicitly represents the member. */
  memberPersonBinding?: AuditMemberPersonBinding;
  primaryPerson: string;
  provenance: AuditReviewProvenance;
  signal: AuditReviewSignal;
  source: AuditReviewSource;
  /** System or channel that produced the candidate; not the identity of the assignee. */
  sourceActorId?: string;
  sourceLabel: string;
  status: AuditReviewStatus;
  statusLabel: string;
  submittedBy: string;
  /** Human who submitted or is responsible for the candidate. */
  submittedByActorId?: string;
  /** Human recipient of the correction; must not point at a service account. */
  correctionAssigneeActorId?: string;
  correctionAssigneeLabel?: string;
  subtitle: string;
  title: string;
  typeLabel: string;
  /** Why the system cannot suggest a KM yet, and the matching options. */
  kpiUnresolvedHint?: string;
  version: number;
};
