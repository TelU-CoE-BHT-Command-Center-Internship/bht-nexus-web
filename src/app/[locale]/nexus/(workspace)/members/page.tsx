import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { memberIdFromSearchParams } from "@/features/members/member-route";
import { NexusMembers } from "@/features/members/members";
import { getNexusMembersContent } from "@/features/members/members-content";
import { membersText } from "@/features/members/members-text";
import { pageLocale } from "@/i18n/page-locale";

export const metadata: Metadata = {
  title: "Anggota",
  description: "Direktori dan profil anggota CoE BHT di BHT Nexus.",
  robots: {
    follow: false,
    index: false,
  },
};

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
