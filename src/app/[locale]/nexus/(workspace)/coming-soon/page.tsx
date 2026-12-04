import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NexusWorkspaceLinkButton } from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { pageText } from "@/i18n/page-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/coming-soon">): Promise<Metadata> {
  return pageMetadata(params, "comingSoon");
}

export default async function EnglishWorkspaceComingSoonPage({
  params,
}: PageProps<"/[locale]/nexus/coming-soon">) {
  const locale = await pageLocale(params);
  if (locale !== "en") notFound();
  const text = pageText(locale).comingSoon;
  return (
    <NexusWorkspacePage
      description={text.pageDescription}
      descriptionId="english-workspace-description"
      title={text.title}
      titleId="english-workspace-title"
    >
      <NexusWorkspaceState
        actions={
          <NexusWorkspaceLinkButton href="/nexus" tone="primary">
            {text.button}
          </NexusWorkspaceLinkButton>
        }
        description={text.stateDescription}
        eyebrow={text.eyebrow}
        title={text.stateTitle}
      />
    </NexusWorkspacePage>
  );
}
