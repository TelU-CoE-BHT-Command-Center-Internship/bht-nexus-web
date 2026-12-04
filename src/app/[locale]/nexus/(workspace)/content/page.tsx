import type { Metadata } from "next";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusContentEditor } from "@/features/content-editor/content-editor";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { pageText } from "@/i18n/page-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/content">): Promise<Metadata> {
  return pageMetadata(params, "content");
}

export default async function NexusContentPage({
  params,
}: PageProps<"/[locale]/nexus/content">) {
  const locale = await pageLocale(params);
  const words = pageText(locale);
  const access = await getNexusWorkspaceAccess();

  if (!nexusWorkspaceCanOpen(access, "content")) {
    return (
      <NexusWorkspacePage
        description={words.content.description}
        descriptionId="content-no-access-description"
        title={words.content.title}
        titleId="content-no-access-title"
      >
        <NexusWorkspaceNoAccess
          description={words.content.noAccessDescription}
          locale={locale}
          returnHref={nexusFirstAccessibleHref(access, locale)}
          returnLabel={words.common.returnToWorkspace}
          title={words.content.noAccessTitle}
        />
      </NexusWorkspacePage>
    );
  }

  return <NexusContentEditor capabilities={access.contentCapabilities} />;
}
