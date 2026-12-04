"use client";

import { useEffect, useState } from "react";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import { AuditReviewDecisionSection } from "@/features/audit-review/audit-review-decision";
import { AuditCandidateDetails } from "@/features/audit-review/audit-review-detail";
import {
  type AuditReviewDrawerProps,
  auditRecordLabel,
  auditSectionIndexes,
} from "@/features/audit-review/audit-review-drawer-model";
import { auditReviewText } from "@/features/audit-review/audit-review-text";
import { useLocale } from "@/i18n/use-locale";

export function NexusAuditReviewDrawer(props: AuditReviewDrawerProps) {
  const { matching, onClose, record, state } = props;
  const copy = auditReviewText(useLocale()).drawer;
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(
    state.reviewTargetRecordId &&
      state.matches.some((match) => match.id === state.reviewTargetRecordId)
      ? state.reviewTargetRecordId
      : state.decision?.targetRecordId &&
          state.matches.some(
            (match) => match.id === state.decision?.targetRecordId,
          )
        ? state.decision.targetRecordId
        : state.matches.length === 1
          ? state.matches[0].id
          : null,
  );
  useEffect(() => {
    if (
      selectedMatchId &&
      !state.matches.some((match) => match.id === selectedMatchId)
    ) {
      setSelectedMatchId(
        state.matches.length === 1 ? state.matches[0].id : null,
      );
    } else if (!selectedMatchId && state.matches.length === 1) {
      // The comparison can arrive after the detail is opened.
      setSelectedMatchId(state.matches[0].id);
    }
  }, [selectedMatchId, state.matches]);
  const selectedMatch = state.matches.find(
    (match) => match.id === selectedMatchId,
  );
  const sectionIndexes = auditSectionIndexes(state.matches.length > 0);

  return (
    <NexusWorkspaceDrawer
      closeLabel={copy.closeLabel}
      description={copy.description}
      eyebrow={`${auditRecordLabel(record.id)} · V${state.version}`}
      onClose={onClose}
      steps={[
        {
          active: true,
          complete: true,
          label: copy.steps.candidate,
          number: 1,
        },
        {
          active: state.status === "waiting",
          complete: state.status !== "waiting",
          label:
            state.matches.length > 0 ? copy.steps.match : copy.steps.evidence,
          number: 2,
        },
        {
          active: state.status !== "waiting",
          complete: state.status === "completed",
          label: copy.steps.decision,
          number: 3,
        },
      ]}
      title={copy.title}
    >
      <AuditCandidateDetails
        indexes={sectionIndexes}
        matching={matching}
        onSelectMatch={setSelectedMatchId}
        record={record}
        selectedMatch={selectedMatch}
        state={state}
      />
      <AuditReviewDecisionSection
        {...props}
        decisionIndex={sectionIndexes.decision}
        key={selectedMatch?.id ?? "no-match"}
        selectedMatch={selectedMatch}
      />
    </NexusWorkspaceDrawer>
  );
}
