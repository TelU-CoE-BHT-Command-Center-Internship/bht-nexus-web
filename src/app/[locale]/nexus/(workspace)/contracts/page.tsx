import type { Metadata } from "next";
import { nexusWorkspaceCanOpen } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusContractProposals } from "@/features/contract-proposals/contract-proposals";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { memberIdFromSearchParams } from "@/shared/members/member-route";
import { getNexusContractProposalContent } from "@/shared/official-records/contract-proposals-content";
import { contractProposalsText } from "@/shared/official-records/contract-proposals-text";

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
      canOpenReviews={nexusWorkspaceCanOpen(access, "reviews")}
      canReadMembers={nexusWorkspaceCanOpen(access, "members")}
      content={content}
      initialMemberId={initialMemberId}
    />
  );
}
