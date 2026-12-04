"use client";

import { NexusWorkspaceError } from "@/components/workspace/workspace-error";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";

export default function WorkspaceErrorBoundary({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const { common, workspaceError } = pageText(useLocale());
  return (
    <NexusWorkspaceError
      description={workspaceError.description}
      errorReference={error.digest}
      referenceLabel={common.referenceLabel}
      retry={retry}
      retryLabel={common.retry}
      title={workspaceError.title}
    />
  );
}
