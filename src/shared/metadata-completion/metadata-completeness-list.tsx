"use client";

import detail from "@/components/workspace/workspace-detail.module.css";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import type {
  MetadataCompletionFieldKey,
  MetadataCompletionFieldState,
  MetadataCompletionProposal,
} from "@/shared/metadata-completion/metadata-completion-model";
import {
  type MetadataCompletionText,
  metadataCompletionText,
} from "@/shared/metadata-completion/metadata-completion-text";

export type NexusMetadataCompletenessItem = {
  fieldState?: MetadataCompletionFieldState;
  key: string;
  label: string;
  missingFieldKey?: MetadataCompletionFieldKey;
  value: string;
};

function proposalSummary(
  text: MetadataCompletionText,
  proposal: MetadataCompletionProposal | undefined,
  key: MetadataCompletionFieldKey,
) {
  const resolution = proposal?.resolutions[key];
  if (!resolution) return null;
  if (resolution.status === "provided") return resolution.value;
  if (resolution.status === "not-available") {
    return fill(text.diajukanSebagaiMemangTidakTersedia, {
      reason: resolution.reason,
    });
  }
  return fill(text.diajukanSebagaiTidakBerlakuReason, {
    reason: resolution.reason,
  });
}

const markerByState = {
  available: "✓",
  "not-applicable": "—",
  "not-available": "−",
  "not-recorded": "−",
  unresolved: "?",
} satisfies Record<MetadataCompletionFieldState, string>;

/** One presentation of metadata status for all official data homes. */
export function NexusMetadataCompletenessList({
  items,
  proposal,
}: {
  items: readonly NexusMetadataCompletenessItem[];
  proposal?: MetadataCompletionProposal;
}) {
  const text = metadataCompletionText(useLocale());
  return (
    <ul className={detail.completenessList}>
      {items.map((item) => {
        const fieldState = item.fieldState ?? "available";
        const isPending = Boolean(item.missingFieldKey && proposal);
        const status = isPending ? "pending" : fieldState;
        const summary = item.missingFieldKey
          ? proposalSummary(text, proposal, item.missingFieldKey)
          : null;

        return (
          <li data-status={status} key={item.key}>
            <span aria-hidden="true" className={detail.completenessMarker}>
              {status === "pending" ? "↗" : markerByState[fieldState]}
            </span>
            <span className={detail.completenessCopy}>
              <strong>{item.label}</strong>
              <small>{summary ?? item.value}</small>
            </span>
            <span className={detail.completenessStatus}>
              {status === "pending"
                ? text.menungguTinjauan
                : text.stateLabels[fieldState]}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
