"use client";

import { NexusWorkspaceLinkButton } from "@/components/workspace/workspace-elements";
import styles from "@/features/manual-submission/manual-submission.module.css";
import type { ManualSubmissionDomain } from "@/features/manual-submission/manual-submission-model";
import { manualSubmissionRoutes } from "@/features/manual-submission/manual-submission-routes";
import { manualSubmissionAvailable } from "@/features/manual-submission/manual-submission-server";
import { useNexusReviewSession } from "@/features/review-session/review-session";
import { useLocale } from "@/i18n/use-locale";

function PlusIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="M10 4v12M4 10h12" />
    </svg>
  );
}

/**
 * Button to the submission form, shown only to accounts that can send a submission to Review for
 * this data type.
 */
export function NexusManualSubmissionLink({
  domain,
  label,
}: {
  domain: ManualSubmissionDomain;
  label: string;
}) {
  const locale = useLocale();
  const { capabilities } = useNexusReviewSession();

  if (!capabilities.canSubmitRecord || !manualSubmissionAvailable(domain)) {
    return null;
  }

  return (
    <NexusWorkspaceLinkButton
      href={manualSubmissionRoutes(locale)[domain].formHref}
      tone="primary"
    >
      <span className={styles.triggerIcon}>
        <PlusIcon />
      </span>
      {label}
    </NexusWorkspaceLinkButton>
  );
}
