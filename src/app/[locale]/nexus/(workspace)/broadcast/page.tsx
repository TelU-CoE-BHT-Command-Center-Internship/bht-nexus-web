import type { Metadata } from "next";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusBroadcast } from "@/features/broadcast/broadcast";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { pageText } from "@/i18n/page-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/broadcast">): Promise<Metadata> {
  return pageMetadata(params, "broadcast");
}

export default async function NexusBroadcastPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/broadcast">) {
  const locale = await pageLocale(params);
  const words = pageText(locale);
  const access = await getNexusWorkspaceAccess();

  if (!nexusWorkspaceCanOpen(access, "broadcast")) {
    return (
      <NexusWorkspacePage
        description={words.broadcast.description}
        descriptionId="broadcast-no-access-description"
        title={words.broadcast.title}
        titleId="broadcast-no-access-title"
      >
        <NexusWorkspaceNoAccess
          description={words.broadcast.noAccessDescription}
          locale={locale}
          returnHref={nexusFirstAccessibleHref(access, locale)}
          returnLabel={words.common.returnToWorkspace}
          title={words.broadcast.noAccessTitle}
        />
      </NexusWorkspacePage>
    );
  }

  const query = await searchParams;
  const initialPublicId = Array.isArray(query.broadcast)
    ? query.broadcast[0]
    : query.broadcast;
  return (
    <NexusBroadcast
      capabilities={access.broadcastCapabilities}
      initialPublicId={initialPublicId}
    />
  );
}
