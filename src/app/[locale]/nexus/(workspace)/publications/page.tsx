import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusPublications } from "@/features/publications/publications";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { memberIdFromSearchParams } from "@/shared/members/member-route";
import { getNexusPublicationsContent } from "@/shared/official-records/publications-content";
import { publicationsText } from "@/shared/official-records/publications-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/publications">): Promise<Metadata> {
  return pageMetadata(params, "publications");
}

export default async function NexusPublicationsPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/publications">) {
  const locale = await pageLocale(params);
  const access = await getNexusWorkspaceAccess();
  const { description, officialNote, title } = getNexusPublicationsContent(
    publicationsText(locale),
  );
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
