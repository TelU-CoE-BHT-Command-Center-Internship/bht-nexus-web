import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { memberIdFromSearchParams } from "@/shared/members/member-route";
import { NexusMembers } from "@/shared/members/members";
import { getNexusMembersContent } from "@/shared/members/members-content";
import { membersText } from "@/shared/members/members-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/members">): Promise<Metadata> {
  return pageMetadata(params, "members");
}

export default async function NexusMembersPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/members">) {
  const locale = await pageLocale(params);
  const access = await getNexusWorkspaceAccess();
  const requestedMemberId = await memberIdFromSearchParams(searchParams);

  return (
    <NexusMembers
      canStartCollection={
        nexusWorkspaceCanOpen(access, "collection") &&
        access.collectionCapabilities.canCreateJob
      }
      capabilities={access.memberCapabilities}
      content={getNexusMembersContent(membersText(locale))}
      initialMemberId={requestedMemberId}
      relatedCatalogIds={
        nexusWorkspaceCanOpen(access, "publications") ? ["publications"] : []
      }
    />
  );
}
