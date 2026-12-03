import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusContractProposals } from "@/features/contract-proposals/contract-proposals";
import { getNexusContractProposalContent } from "@/features/contract-proposals/contract-proposals-content";
import {
  memberIdFromSearchParams,
  type NexusMemberFilteredPageProps,
} from "@/features/members/member-route";

export const metadata: Metadata = {
  title: "Kontrak & Proposal",
  description: "Kontrak dan proposal resmi CoE BHT pada BHT Nexus.",
  robots: {
    follow: false,
    index: false,
  },
};

export default async function NexusContractProposalPage({
  searchParams,
}: NexusMemberFilteredPageProps) {
  const access = await getNexusWorkspaceAccess();
  const content = getNexusContractProposalContent();
  const initialMemberId = await memberIdFromSearchParams(searchParams);

  return (
    <NexusContractProposals
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      content={content}
      initialMemberId={initialMemberId}
    />
  );
}
