import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusContractProposals } from "@/features/contract-proposals/contract-proposals";
import { getNexusContractProposalContent } from "@/features/contract-proposals/contract-proposals-content";
import { contractProposalsText } from "@/features/contract-proposals/contract-proposals-text";
import { memberIdFromSearchParams } from "@/features/members/member-route";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/contracts">): Promise<Metadata> {
  return pageMetadata(params, "contracts");
}

export default async function NexusContractProposalPage({
  params,
  searchParams,
}: PageProps<"/[locale]/nexus/contracts">) {
  const locale = await pageLocale(params);
  const access = await getNexusWorkspaceAccess();
  const content = getNexusContractProposalContent(
    contractProposalsText(locale),
  );
  const initialMemberId = await memberIdFromSearchParams(searchParams);

  return (
    <NexusContractProposals
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      content={content}
      initialMemberId={initialMemberId}
    />
  );
}
