"use client";

import type { ReactNode } from "react";
import { NexusWorkspaceLinkButton } from "@/components/workspace/workspace-elements";
import styles from "@/features/members/member-context.module.css";
import { membersText } from "@/features/members/members-text";
import { useLocale } from "@/i18n/use-locale";

type NexusMemberContextProps = {
  action?: ReactNode;
  description?: string;
  /** Replacement icon when the context is not a single member, for example a cluster. */
  icon?: ReactNode;
  label: string;
  memberName: string;
  sourceLabel?: string;
};

function MemberContextIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="m7 7 10 10M17 7 7 17" />
    </svg>
  );
}

export function NexusMemberContext({
  action,
  description,
  icon,
  label,
  memberName,
  sourceLabel,
}: NexusMemberContextProps) {
  return (
    <section aria-label={label} className={styles.contextCard}>
      <span aria-hidden="true" className={styles.iconWrap}>
        {icon ?? <MemberContextIcon />}
      </span>
      <div className={styles.identity}>
        <span className={styles.label}>{label}</span>
        <span className={styles.memberLine}>
          <strong>{memberName}</strong>
          {sourceLabel ? (
            <span className={styles.sourceBadge}>{sourceLabel}</span>
          ) : null}
        </span>
        {description ? <p>{description}</p> : null}
      </div>
      {action ? <div className={styles.action}>{action}</div> : null}
    </section>
  );
}

export function NexusMemberContextFilter({
  clearHref,
  memberId,
  memberName,
  unsupportedDescription,
}: {
  clearHref: string;
  memberId?: string;
  /** Member name from the directory, when the account may read it. */
  memberName?: string;
  /**
   * Set when this catalogue cannot be filtered per member yet. The card then says the list below is
   * not filtered instead of pretending.
   */
  unsupportedDescription?: string;
}) {
  const locale = useLocale();
  const text = membersText(locale);
  if (!memberId) return null;

  return (
    <NexusMemberContext
      action={
        <NexusWorkspaceLinkButton href={clearHref}>
          <CloseIcon />
          {text.hapusFilter}
        </NexusWorkspaceLinkButton>
      }
      description={unsupportedDescription}
      label={
        unsupportedDescription
          ? text.filterAnggotaBelumTersedia
          : text.filterAnggotaAktif
      }
      memberName={memberName ?? text.anggotaTerpilih}
    />
  );
}
