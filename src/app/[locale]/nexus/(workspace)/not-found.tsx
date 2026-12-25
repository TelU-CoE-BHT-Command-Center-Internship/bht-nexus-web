"use client";

import { NexusWorkspaceLinkButton } from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { workspaceHome } from "@/i18n/nexus-routes";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";

export default function WorkspaceNotFound() {
  const locale = useLocale();
  const { common, notFound: text } = pageText(locale);
  return (
    <NexusWorkspacePage
      description={text.description}
      descriptionId="workspace-not-found-description"
      title={text.title}
      titleId="workspace-not-found-title"
    >
      <NexusWorkspaceState
        actions={
          <NexusWorkspaceLinkButton href={workspaceHome(locale)} tone="primary">
            {common.returnToWorkspace}
          </NexusWorkspaceLinkButton>
        }
        description={text.stateDescription}
        eyebrow={text.eyebrow}
        title={text.stateTitle}
      />
    </NexusWorkspacePage>
  );
}
