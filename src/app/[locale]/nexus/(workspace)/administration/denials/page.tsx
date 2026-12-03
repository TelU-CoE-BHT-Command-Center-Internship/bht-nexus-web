import type { Metadata } from "next";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import { nexusAdministrationHomeHref } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusAuditDenials } from "@/features/audit-denials/audit-denials";
import { pageLocale } from "@/i18n/page-locale";
import { pageText } from "@/i18n/page-text";
import { workspaceHref } from "@/lib/nexus-routes";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/administration/denials">): Promise<Metadata> {
  const { title, description } = pageText(await pageLocale(params)).denials;
  return { title, description, robots: { follow: false, index: false } };
}

export default async function NexusAuditDenialsPage({
  params,
}: PageProps<"/[locale]/nexus/administration/denials">) {
  const locale = await pageLocale(params);
  const words = pageText(locale);
  const access = await getNexusWorkspaceAccess();
  const capabilities = access.administrationCapabilities;

  if (!capabilities.canReadAudit) {
    return (
      <NexusWorkspacePage
        description={words.denials.description}
        descriptionId="audit-denials-no-access-description"
        title={words.denials.title}
        titleId="audit-denials-no-access-title"
      >
        <NexusWorkspaceNoAccess
          description={words.denials.noAccessDescription}
          locale={locale}
          returnHref={nexusFirstAccessibleHref(access, locale)}
          returnLabel={words.common.returnToWorkspace}
          title={words.denials.noAccessTitle}
        />
      </NexusWorkspacePage>
    );
  }

  const administrationHref = nexusAdministrationHomeHref(capabilities, locale);

  return (
    <NexusAuditDenials
      administrationHref={
        administrationHref === workspaceHref(locale, "administration/denials")
          ? undefined
          : administrationHref
      }
    />
  );
}
