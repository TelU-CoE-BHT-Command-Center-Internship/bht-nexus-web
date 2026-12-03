"use client";

import { NexusWorkspaceError } from "@/components/workspace/workspace-error";
import { NexusWorkspaceLoading } from "@/components/workspace/workspace-loading";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";

type Section = keyof ReturnType<typeof pageText>["states"];

/** Loading state of a route segment, with the words of its section from data/content/pages.json. */
export function NexusRouteLoading({ section }: { section: Section }) {
  const { states } = pageText(useLocale());
  return <NexusWorkspaceLoading label={states[section].loading} />;
}

/** Error boundary body of a route segment. */
export function NexusRouteError({
  error,
  retry,
  section,
}: {
  error: Error & { digest?: string };
  retry: () => void;
  section: Section;
}) {
  const { common, states } = pageText(useLocale());
  return (
    <NexusWorkspaceError
      description={states[section].errorDescription}
      errorReference={error.digest}
      referenceLabel={common.referenceLabel}
      retry={retry}
      retryLabel={common.retry}
      title={states[section].errorTitle}
    />
  );
}
