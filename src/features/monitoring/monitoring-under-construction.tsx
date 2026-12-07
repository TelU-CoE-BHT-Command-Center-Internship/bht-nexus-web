"use client";

import constructionImage from "@data/assets/stock/monitoring-under-construction.webp";
import Image from "next/image";
import type { ReactNode } from "react";
import {
  NexusWorkspaceButton,
  NexusWorkspaceLinkButton,
} from "@/components/workspace/workspace-elements";
import { fill } from "@/i18n/fill";
import { workspaceHref } from "@/i18n/nexus-routes";
import { useLocale } from "@/i18n/use-locale";
import { COE_BHT_LINKS } from "@/shared/content/coe-bht";
import { nexusDomainSlug } from "@/shared/official-records/monitoring-evaluation";
import styles from "./monitoring.module.css";
import type { NexusMonitoringDomain } from "./monitoring-domains";
import { MonitoringIcon } from "./monitoring-ui";
import { monitoringUiText } from "./monitoring-ui-text";

const sourceRoutes: Record<string, string> = {
  academic: "academic",
  business: "contracts",
  innovation: "intellectual-property",
  "community-service": "activities",
  proposals: "contracts",
};

/**
 * "Being prepared" state in KM Monitoring. One shape, so every domain without monitoring yet uses
 * the same visual language, while the caller decides the content.
 */
function MonitoringConstructionState({
  actions,
  description,
  eyebrow,
  note,
  title,
  titleId,
}: {
  actions: ReactNode;
  description: string;
  eyebrow: string;
  note?: ReactNode;
  title: string;
  titleId: string;
}) {
  return (
    <section aria-labelledby={titleId} className={styles.constructionState}>
      <div aria-hidden="true" className={styles.constructionVisual}>
        <Image
          alt=""
          placeholder="blur"
          priority
          sizes="(max-width: 48rem) 92vw, 44rem"
          src={constructionImage}
        />
      </div>
      <div className={styles.constructionCopy}>
        <span className={styles.constructionEyebrow}>{eyebrow}</span>
        <h3 id={titleId}>{title}</h3>
        <p>{description}</p>
      </div>
      <div className={styles.constructionActions}>{actions}</div>
      {note ? <div className={styles.constructionNote}>{note}</div> : null}
    </section>
  );
}

export function NexusMonitoringUnderConstruction({
  domain,
  onBack,
  periodLabel,
}: {
  domain: NexusMonitoringDomain;
  onBack: () => void;
  periodLabel: string;
}) {
  const locale = useLocale();
  const ui = monitoringUiText(locale);
  const sourceRoute = domain.category
    ? sourceRoutes[nexusDomainSlug(domain.category)]
    : undefined;
  const sourceHref = sourceRoute
    ? workspaceHref(locale, sourceRoute)
    : undefined;
  const hasRecords = domain.records > 0;

  return (
    <MonitoringConstructionState
      actions={
        <>
          <NexusWorkspaceButton onClick={onBack} tone="primary" type="button">
            {ui.underConstruction.backButton}
          </NexusWorkspaceButton>
          {sourceHref ? (
            <NexusWorkspaceLinkButton href={sourceHref} tone="secondary">
              {ui.underConstruction.viewOfficialData}
            </NexusWorkspaceLinkButton>
          ) : null}
          <NexusWorkspaceLinkButton
            href={`${COE_BHT_LINKS.email}?subject=${encodeURIComponent(ui.underConstruction.emailSubject)}`}
            tone="secondary"
          >
            {ui.underConstruction.contactManager}
          </NexusWorkspaceLinkButton>
        </>
      }
      description={fill(ui.underConstruction.description, {
        count: domain.indicators,
        domain: domain.label,
        period: periodLabel,
      })}
      eyebrow={ui.underConstruction.eyebrow}
      note={
        <>
          <span aria-hidden="true">
            <MonitoringIcon name={hasRecords ? "database" : "alert"} />
          </span>
          <p>
            <strong>
              {hasRecords
                ? fill(ui.underConstruction.hasRecordsLead, {
                    count: domain.records,
                  })
                : ui.underConstruction.noRecordsLead}
            </strong>{" "}
            {hasRecords
              ? ui.underConstruction.hasRecordsNote
              : ui.underConstruction.noRecordsNote}
          </p>
        </>
      }
      title={fill(ui.underConstruction.title, { domain: domain.label })}
      titleId="monitoring-construction-title"
    />
  );
}
