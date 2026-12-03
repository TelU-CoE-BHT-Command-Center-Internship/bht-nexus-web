import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusActivities } from "@/features/activities/activities";
import { getNexusActivitiesContent } from "@/features/activities/activities-content";
import {
  memberIdFromSearchParams,
  type NexusMemberFilteredPageProps,
} from "@/features/members/member-route";

export const metadata: Metadata = {
  title: "Kegiatan & Pengabdian",
  description: "Kegiatan dan pengabdian resmi CoE BHT pada BHT Nexus.",
  robots: {
    follow: false,
    index: false,
  },
};

export default async function NexusActivitiesPage({
  searchParams,
}: NexusMemberFilteredPageProps) {
  const access = await getNexusWorkspaceAccess();
  const { description, officialNote, title } = getNexusActivitiesContent();
  const initialMemberId = await memberIdFromSearchParams(searchParams);

  return (
    <NexusActivities
      canOpenReviews={nexusWorkspaceCanOpen(access, "reviews")}
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      content={{ description, officialNote, title }}
      initialMemberId={initialMemberId}
    />
  );
}
