import type { Metadata } from "next";
import {
  nexusCanOpenRoleManagement,
  nexusWorkspaceCanOpen,
} from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusRoleManagement } from "@/features/access-policy/role-management";
import { pageLocale } from "@/i18n/page-locale";
import { pageText } from "@/i18n/page-text";
import { workspaceHref } from "@/lib/nexus-routes";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/administration/roles">): Promise<Metadata> {
  const { title, description } = pageText(await pageLocale(params)).roles;
  return { title, description, robots: { follow: false, index: false } };
}

export default async function NexusRolePage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/administration/roles">) {
  const locale = await pageLocale(params);
  const words = pageText(locale);
  const access = await getNexusWorkspaceAccess();
  const query = await searchParams;
  const role = Array.isArray(query.role) ? query.role[0] : query.role;

  if (
    !nexusWorkspaceCanOpen(access, "administration") ||
    !nexusCanOpenRoleManagement(access.administrationCapabilities)
  ) {
    return (
      <NexusWorkspacePage
        description={words.roles.description}
        descriptionId="role-management-no-access-description"
        title={words.roles.title}
        titleId="role-management-no-access-title"
      >
        <NexusWorkspaceNoAccess
          description={words.roles.noAccessDescription}
          locale={locale}
          returnHref={workspaceHref(locale, "administration")}
          returnLabel={words.common.returnToAdministration}
          title={words.roles.noAccessTitle}
        />
      </NexusWorkspacePage>
    );
  }

  return (
    <NexusRoleManagement
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      capabilities={access.administrationCapabilities}
      hasInitialRoleContext={Object.hasOwn(query, "role")}
      initialRoleId={role}
    />
  );
}
