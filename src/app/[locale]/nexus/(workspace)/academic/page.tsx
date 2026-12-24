import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusAcademic } from "@/features/academic/academic";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { memberIdFromSearchParams } from "@/shared/members/member-route";
import { getNexusAcademicContent } from "@/shared/official-records/academic-content";
import { academicText } from "@/shared/official-records/academic-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/academic">): Promise<Metadata> {
  return pageMetadata(params, "academic");
}

export default async function NexusAcademicPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/academic">) {
  const locale = await pageLocale(params);
  const access = await getNexusWorkspaceAccess();
  const content = getNexusAcademicContent(academicText(locale));
  const initialMemberId = await memberIdFromSearchParams(searchParams);

  return (
    <NexusAcademic
      canOpenReviews={nexusWorkspaceCanOpen(access, "reviews")}
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      content={content}
      initialMemberId={initialMemberId}
    />
  );
}
