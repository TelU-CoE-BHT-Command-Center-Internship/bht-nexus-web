import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusAcademic } from "@/features/academic/academic";
import { getNexusAcademicContent } from "@/features/academic/academic-content";
import {
  memberIdFromSearchParams,
  type NexusMemberFilteredPageProps,
} from "@/features/members/member-route";

export const metadata: Metadata = {
  title: "Akademik",
  description: "Kegiatan akademik resmi CoE BHT pada BHT Nexus.",
  robots: {
    follow: false,
    index: false,
  },
};

export default async function NexusAcademicPage({
  searchParams,
}: NexusMemberFilteredPageProps) {
  const access = await getNexusWorkspaceAccess();
  const content = getNexusAcademicContent();
  const initialMemberId = await memberIdFromSearchParams(searchParams);

  return (
    <NexusAcademic
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      content={content}
      initialMemberId={initialMemberId}
    />
  );
}
