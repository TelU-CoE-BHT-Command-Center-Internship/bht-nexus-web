import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusIntellectualProperty } from "@/features/intellectual-property/intellectual-property";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { memberIdFromSearchParams } from "@/shared/members/member-route";
import { getNexusIntellectualPropertyContent } from "@/shared/official-records/intellectual-property-content";
import { intellectualPropertyText } from "@/shared/official-records/intellectual-property-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/intellectual-property">): Promise<Metadata> {
  return pageMetadata(params, "intellectualProperty");
}

export default async function NexusIntellectualPropertyPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/intellectual-property">) {
  const locale = await pageLocale(params);
  const access = await getNexusWorkspaceAccess();
  const content = getNexusIntellectualPropertyContent(
    intellectualPropertyText(locale),
  );
  const initialMemberId = await memberIdFromSearchParams(searchParams);

  return (
    <NexusIntellectualProperty
      canOpenReviews={nexusWorkspaceCanOpen(access, "reviews")}
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      content={content}
      initialMemberId={initialMemberId}
    />
  );
}
