import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusUserAccessLive } from "@/features/access-policy/user-access-server";
import { pageLocale } from "@/i18n/page-locale";
import { pageText } from "@/i18n/page-text";
import { workspaceHref } from "@/lib/nexus-routes";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/administration/access">): Promise<Metadata> {
  const { title, description } = pageText(await pageLocale(params)).access;
  return { title, description, robots: { follow: false, index: false } };
}

export default async function NexusUserAccessPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/administration/access">) {
  const locale = await pageLocale(params);
  const words = pageText(locale);
  const access = await getNexusWorkspaceAccess();
  const query = await searchParams;
  const account = Array.isArray(query.account)
    ? query.account[0]
    : query.account;

  if (
    !nexusWorkspaceCanOpen(access, "administration") ||
    !access.administrationCapabilities.canManageUserOverrides
  ) {
    return (
      <NexusWorkspacePage
        description={words.access.description}
        descriptionId="user-access-no-access-description"
        title={words.access.title}
        titleId="user-access-no-access-title"
      >
        <NexusWorkspaceNoAccess
          description={words.access.noAccessDescription}
          locale={locale}
          returnHref={workspaceHref(locale, "administration")}
          returnLabel={words.common.returnToAdministration}
          title={words.access.noAccessTitle}
        />
      </NexusWorkspacePage>
    );
  }

  return (
    <NexusUserAccessLive
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      capabilities={access.administrationCapabilities}
      initialAccountId={account}
    />
  );
}
