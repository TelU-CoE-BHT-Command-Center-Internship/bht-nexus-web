import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { memberIdFromSearchParams } from "@/features/members/member-route";
import { NexusPublications } from "@/features/publications/publications";
import { getNexusPublicationsContent } from "@/features/publications/publications-content";
import { publicationsText } from "@/features/publications/publications-text";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";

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
