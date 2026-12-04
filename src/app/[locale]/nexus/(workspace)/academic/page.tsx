import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusAcademic } from "@/features/academic/academic";
import { getNexusAcademicContent } from "@/features/academic/academic-content";
import { academicText } from "@/features/academic/academic-text";
import { memberIdFromSearchParams } from "@/features/members/member-route";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";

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
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      content={content}
      initialMemberId={initialMemberId}
    />
  );
}
