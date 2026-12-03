import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import {
  memberIdFromSearchParams,
  type NexusMemberFilteredPageProps,
} from "@/features/members/member-route";
import { NexusMembers } from "@/features/members/members";
import { getNexusMembersContent } from "@/features/members/members-content";

export const metadata: Metadata = {
  title: "Anggota",
  description: "Direktori dan profil anggota CoE BHT di BHT Nexus.",
  robots: {
    follow: false,
    index: false,
  },
};

export default async function NexusMembersPage({
  searchParams,
}: NexusMemberFilteredPageProps) {
  const access = await getNexusWorkspaceAccess();
  const requestedMemberId = await memberIdFromSearchParams(searchParams);

  return (
    <NexusMembers
      canStartCollection={
        nexusWorkspaceCanOpen(access, "collection") &&
        access.collectionCapabilities.canCreateJob
      }
      capabilities={access.memberCapabilities}
      content={getNexusMembersContent()}
      initialMemberId={requestedMemberId}
      relatedCatalogIds={["publications"]}
    />
  );
}
