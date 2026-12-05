"use client";

import { NexusWorkspaceLinkButton } from "@/components/workspace/workspace-elements";
import { useLocale } from "@/i18n/use-locale";
import type { ManualSubmissionDomain } from "@/shared/review-session/manual-submission-model";
import { manualSubmissionRoutes } from "@/shared/review-session/manual-submission-routes";
import { manualSubmissionAvailable } from "@/shared/review-session/manual-submission-server";
import { useNexusReviewSession } from "@/shared/review-session/review-session";
import styles from "./manual-submission-link.module.css";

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
