import type { Metadata } from "next";
import { nexusFirstAccessibleHref } from "@/components/shell/dashboard-shell-content";
import { nexusAdministrationHomeHref } from "@/components/shell/workspace-access";
import { getNexusWorkspaceAccess } from "@/components/shell/workspace-session";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { NexusAuditDenials } from "@/features/audit-denials/audit-denials";
import { workspaceHref } from "@/i18n/nexus-routes";
import { pageLocale } from "@/i18n/page-locale";
import { pageMetadata } from "@/i18n/page-metadata";
import { pageText } from "@/i18n/page-text";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/nexus/administration/denials">): Promise<Metadata> {
  return pageMetadata(params, "denials");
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
