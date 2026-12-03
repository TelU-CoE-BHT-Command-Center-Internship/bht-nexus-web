import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { memberIdFromSearchParams } from "@/features/members/member-route";
import { NexusMembers } from "@/features/members/members";
import { getNexusMembersContent } from "@/features/members/members-content";
import { membersText } from "@/features/members/members-text";
import { pageLocale } from "@/i18n/page-locale";
import { pageText } from "@/i18n/page-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/members">): Promise<Metadata> {
  const { title, description } = pageText(await pageLocale(params)).members;
  return { title, description, robots: { follow: false, index: false } };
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
      relatedCatalogIds={["publications"]}
    />
  );
}
