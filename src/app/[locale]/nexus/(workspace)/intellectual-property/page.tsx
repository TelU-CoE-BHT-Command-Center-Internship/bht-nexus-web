import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusIntellectualProperty } from "@/features/intellectual-property/intellectual-property";
import { getNexusIntellectualPropertyContent } from "@/features/intellectual-property/intellectual-property-content";
import {
  memberIdFromSearchParams,
  type NexusMemberFilteredPageProps,
} from "@/features/members/member-route";

export const metadata: Metadata = {
  title: "Kekayaan Intelektual",
  description: "Kekayaan intelektual resmi CoE BHT pada BHT Nexus.",
  robots: {
    follow: false,
    index: false,
  },
};

export default async function NexusIntellectualPropertyPage({
  searchParams,
}: NexusMemberFilteredPageProps) {
  const access = await getNexusWorkspaceAccess();
  const content = getNexusIntellectualPropertyContent();
  const initialMemberId = await memberIdFromSearchParams(searchParams);

  return (
    <NexusIntellectualProperty
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      content={content}
      initialMemberId={initialMemberId}
    />
  );
}
