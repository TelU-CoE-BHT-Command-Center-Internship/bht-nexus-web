"use client";

import { NexusWorkspaceError } from "@/components/workspace/workspace-error";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";

export default function NexusMonitoringErrorBoundary({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const { common, monitoring } = pageText(useLocale());
  return (
    <NexusWorkspaceError
      description={monitoring.errorDescription}
      errorReference={error.digest}
      referenceLabel={common.referenceLabel}
      retry={retry}
      retryLabel={monitoring.errorRetry}
      title={monitoring.errorTitle}
    />
  );
}
