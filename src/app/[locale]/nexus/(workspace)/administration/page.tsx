import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import {
  nexusAdministrationHomeHref,
  nexusWorkspaceCanOpen,
} from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { getNexusAdministrationContent } from "@/features/administration/administration-content";
import { NexusAdministrationLive } from "@/features/administration/administration-server";
import { administrationText } from "@/features/administration/administration-text";
import { pageLocale } from "@/i18n/page-locale";
import { pageText } from "@/i18n/page-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/administration">): Promise<Metadata> {
  const { title, description } = pageText(
    await pageLocale(params),
  ).administration;
  return { title, description, robots: { follow: false, index: false } };
}

function firstSearchParam(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NexusAdministrationPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/administration">) {
  const locale = await pageLocale(params);
  const words = pageText(locale);
  const content = getNexusAdministrationContent(administrationText(locale));
  const access = await getNexusWorkspaceAccess();
  const query = await searchParams;

  const capabilities = access.administrationCapabilities;
  const administrationHome = nexusAdministrationHomeHref(capabilities, locale);

  /*
   * An account that may only open Roles or the access denial log is sent to the Administration page
   * it may open.
   */
  if (
    nexusWorkspaceCanOpen(access, "administration") &&
    !capabilities.canReadAccounts &&
    administrationHome
  ) {
    redirect(administrationHome);
  }

  if (
    !nexusWorkspaceCanOpen(access, "administration") ||
    !capabilities.canReadAccounts
  ) {
    return (
      <NexusWorkspacePage
        description={content.description}
        descriptionId="administration-no-access-description"
        title={content.title}
        titleId="administration-no-access-title"
      >
        <NexusWorkspaceNoAccess
          description={words.administration.noAccessDescription}
          locale={locale}
          returnHref={nexusFirstAccessibleHref(access, locale)}
          returnLabel={words.common.returnToWorkspace}
          title={words.administration.noAccessTitle}
        />
      </NexusWorkspacePage>
    );
  }

  return (
    <NexusAdministrationLive
      canOpenAudit={capabilities.canReadAudit}
      canOpenMembers={nexusWorkspaceCanOpen(access, "members")}
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      capabilities={capabilities}
      content={content}
      hasInitialAccountContext={Object.hasOwn(query, "account")}
      hasInitialInviteMemberContext={Object.hasOwn(query, "inviteMember")}
      initialAccountId={firstSearchParam(query.account)}
      initialInviteMemberId={firstSearchParam(query.inviteMember)}
    />
  );
}
