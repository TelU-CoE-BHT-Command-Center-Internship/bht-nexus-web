import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NexusWorkspaceLinkButton } from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { pageLocale } from "@/i18n/page-locale";

export const metadata: Metadata = {
  title: "BHT Nexus in English",
  description:
    "BHT Nexus is currently available in Indonesian. The English version will be available soon.",
  robots: { follow: false, index: false },
};

export default async function EnglishWorkspaceComingSoonPage({
  params,
}: PageProps<"/[locale]/nexus/coming-soon">) {
  if ((await pageLocale(params)) !== "en") notFound();
  return (
    <NexusWorkspacePage
      description="BHT Nexus is currently available in Indonesian."
      descriptionId="english-workspace-description"
      title="BHT Nexus in English"
      titleId="english-workspace-title"
    >
      <NexusWorkspaceState
        actions={
          <NexusWorkspaceLinkButton href="/nexus" tone="primary">
            Continue in Indonesian
          </NexusWorkspaceLinkButton>
        }
        description="Please continue in Indonesian to access BHT Nexus services and information. Thank you for your patience."
        eyebrow="Coming soon"
        title="The English version will be available soon"
      />
    </NexusWorkspacePage>
  );
}
