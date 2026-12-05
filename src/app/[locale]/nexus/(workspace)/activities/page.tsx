import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusActivities } from "@/features/activities/activities";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { memberIdFromSearchParams } from "@/shared/members/member-route";
import { getNexusActivitiesContent } from "@/shared/official-records/activities-content";
import { activitiesText } from "@/shared/official-records/activities-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/activities">): Promise<Metadata> {
  return pageMetadata(params, "activities");
}

export default async function NexusActivitiesPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/activities">) {
  const locale = await pageLocale(params);
  const access = await getNexusWorkspaceAccess();
  const { description, officialNote, title } = getNexusActivitiesContent(
    activitiesText(locale),
  );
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
