"use client";

import { NexusWorkspaceLoading } from "@/components/workspace/workspace-loading";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";

export default function Loading() {
  return (
    <NexusWorkspaceLoading
      label={pageText(useLocale()).common.loadingWorkspace}
    />
  );
}
