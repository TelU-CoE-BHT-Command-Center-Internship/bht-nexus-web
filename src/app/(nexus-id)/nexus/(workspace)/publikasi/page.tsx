import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import {
  memberIdFromSearchParams,
  type NexusMemberFilteredPageProps,
} from "@/features/members/member-route";
import { NexusPublications } from "@/features/publications/publications";
import { getNexusPublicationsContent } from "@/features/publications/publications-content";

export const metadata: Metadata = {
  title: "Publikasi",
  description: "Koleksi publikasi resmi BHT Nexus.",
  robots: {
    follow: false,
    index: false,
  },
};

export default async function NexusPublicationsPage({
  searchParams,
}: NexusMemberFilteredPageProps) {
  const access = await getNexusWorkspaceAccess();
  const { description, officialNote, title } = getNexusPublicationsContent();
  const initialMemberId = await memberIdFromSearchParams(searchParams);

  return (
    <NexusPublications
      canOpenReviews={nexusWorkspaceCanOpen(access, "reviews")}
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      content={{ description, officialNote, title }}
      initialMemberId={initialMemberId}
    />
  );
}
