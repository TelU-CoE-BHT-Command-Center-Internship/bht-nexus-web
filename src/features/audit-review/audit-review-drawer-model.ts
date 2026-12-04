import { displayRecordId } from "@/components/workspace/workspace-format";
import type {
  AuditDecisionKind,
  AuditKpiResolution,
  AuditMemberPersonBinding,
  AuditOfficialMatch,
  AuditPersonMapping,
  AuditReviewRecord,
  AuditReviewStatus,
} from "@/features/audit-review/audit-review-content";
import type { AuditReviewText } from "@/features/audit-review/audit-review-text";
import type { MetadataCompletionResolutions } from "@/features/metadata-completion/metadata-completion-model";
import type {
  AuditRuntimeState,
  NexusRecordCapabilities,
} from "@/features/review-session/review-session";
import { fill } from "@/i18n/fill";

export type { AuditRuntimeState };

/** Matching state of the candidate against the Official Data, read from the server. */
export type AuditReviewMatching = {
  errorMessage?: string;
  onRetry?: () => void;
  state: "error" | "loading" | "ready";
};

export type AuditReviewDrawerProps = {
  capabilities: NexusRecordCapabilities;
  matching?: AuditReviewMatching;
  onClose: () => void;
  /** Saves the decision; returns a message when the server rejects it. */
  onDecide: (
    kind: AuditDecisionKind,
    note: string,
    fieldIds: string[],
    targetRecordId?: string,
    kpiResolution?: AuditKpiResolution,
    memberPersonBinding?: AuditMemberPersonBinding,
    targetPersonId?: string,
    personMappings?: AuditPersonMapping[],
  ) => Promise<string | undefined>;
  /** Sends the correction; returns a message when the server rejects it. */
  onResubmit: (
    values: Record<string, string>,
    evidenceNote: string,
    resolutions?: MetadataCompletionResolutions,
  ) => Promise<string | undefined>;
  record: AuditReviewRecord;
  state: AuditRuntimeState;
};

export type ReviewSectionIndexes = {
  comparison: string;
  decision: string;
  match: string;
  metadata: string;
  source: string;
};

/** Record ID for display; a UUID is shortened to its first eight characters. */
export const auditRecordLabel = displayRecordId;

export function auditStatusLabel(
  status: AuditReviewStatus,
  labels: AuditReviewText["page"]["statuses"],
) {
  return labels[status];
}

export function auditStatusTone(status: AuditReviewStatus) {
  if (status === "completed") return "success" as const;
  if (status === "needs_fix") return "danger" as const;
  return "waiting" as const;
}

export function auditSourceTone(source: AuditReviewRecord["source"]) {
  if (source === "sinta") return "success" as const;
  if (source === "scholar") return "info" as const;
  if (source === "document") return "waiting" as const;
  return "neutral" as const;
}

export function auditCurrentValue(
  record: AuditReviewRecord,
  state: AuditRuntimeState,
  fieldId: string,
) {
  const field = record.fields.find((item) => item.id === fieldId);
  const original = field?.rawValue ?? field?.value;
  return state.correction?.after[fieldId] ?? original ?? "—";
}

export function auditDisplayValue(
  record: AuditReviewRecord,
  state: AuditRuntimeState,
  fieldId: string,
) {
  const field = record.fields.find((item) => item.id === fieldId);
  const value = auditCurrentValue(record, state, fieldId);
  return (
    field?.input?.choices?.find((choice) => choice.value === value)?.label ??
    value
  );
}

export function auditEffectiveTitle(
  record: AuditReviewRecord,
  state: AuditRuntimeState,
) {
  const titleField = record.fields.find((item) =>
    ["activity_title", "title"].includes(item.id),
  );
  return titleField
    ? auditCurrentValue(record, state, titleField.id) || record.title
    : record.title;
}

export function auditEffectiveSubtitle(
  record: AuditReviewRecord,
  state: AuditRuntimeState,
) {
  if (!state.correction) return record.subtitle;

  const values = record.fields
    .filter((item) => !["activity_title", "title"].includes(item.id))
    .map((item) => auditDisplayValue(record, state, item.id).trim())
    .filter((value) => value && value !== "—")
    .slice(0, 2);

  return values.length > 0 ? values.join(" · ") : record.subtitle;
}

export function auditEvaluationPeriodLabel(
  record: AuditReviewRecord,
  unsetLabel: string,
) {
  return record.evaluationPeriodLabel ?? unsetLabel;
}

export function auditSectionIndexes(
  hasOfficialMatch: boolean,
): ReviewSectionIndexes {
  return hasOfficialMatch
    ? {
        comparison: "03",
        decision: "05",
        match: "02",
        metadata: "01",
        source: "04",
      }
    : {
        comparison: "",
        decision: "04",
        match: "02",
        metadata: "01",
        source: "03",
      };
}

export function auditDecisionConsequence(
  choice: AuditDecisionKind | null,
  copy: AuditReviewText["drawer"]["consequences"],
  selectedMatch?: AuditOfficialMatch,
) {
  if (choice === "merged") {
    return {
      body: fill(copy.mergedBody, {
        target: selectedMatch
          ? auditRecordLabel(selectedMatch.id)
          : copy.selectedFallback,
      }),
      title: copy.mergedTitle,
    };
  }
  if (choice === "approved_update") {
    return {
      body: fill(copy.approvedUpdateBody, {
        target: selectedMatch
          ? auditRecordLabel(selectedMatch.id)
          : copy.selectedOfficialFallback,
      }),
      title: copy.approvedUpdateTitle,
    };
  }
  if (choice === "approved_completion") {
    return {
      body: fill(copy.approvedCompletionBody, {
        target: selectedMatch
          ? auditRecordLabel(selectedMatch.id)
          : copy.targetOfficialFallback,
      }),
      title: copy.approvedCompletionTitle,
    };
  }
  if (choice === "approved_new") {
    return {
      body: copy.approvedNewBody,
      title: copy.approvedNewTitle,
    };
  }
  if (choice === "changes_requested") {
    return {
      body: copy.changesRequestedBody,
      title: copy.changesRequestedTitle,
    };
  }
  if (choice === "rejected") {
    return {
      body: copy.rejectedBody,
      title: copy.rejectedTitle,
    };
  }
  return {
    body: copy.noneBody,
    title: copy.noneTitle,
  };
}
