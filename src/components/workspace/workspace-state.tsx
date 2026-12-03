import type { ReactNode } from "react";
import { NexusWorkspaceLinkButton } from "@/components/workspace/workspace-elements";
import styles from "@/components/workspace/workspace-state.module.css";
import { workspaceText } from "@/components/workspace/workspace-text";
import type { Locale } from "@/i18n/locales";

type NexusWorkspaceStateProps = {
  actions?: ReactNode;
  description: string;
  eyebrow: string;
  /** `false` when the state sits inside an already framed panel. */
  framed?: boolean;
  title: string;
  tone?: "danger" | "info";
};

function StateIcon({ tone }: { tone: "danger" | "info" }) {
  return tone === "danger" ? (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M12 8v4.5M12 16h.01" />
      <path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    </svg>
  ) : (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8h.01" />
    </svg>
  );
}

/**
 * State of a page or page section that cannot show its content: failed to load, not found, not
 * available or access restricted. Shown as a content-width panel with centred content, like the
 * empty state of a list.
 */
export function NexusWorkspaceState({
  actions,
  description,
  eyebrow,
  framed = true,
  title,
  tone = "info",
}: NexusWorkspaceStateProps) {
  return (
    <section
      aria-live="polite"
      className={styles.state}
      data-framed={framed || undefined}
      data-tone={tone}
      role={tone === "danger" ? "alert" : undefined}
    >
      <span aria-hidden="true" className={styles.icon}>
        <StateIcon tone={tone} />
      </span>
      <span className={styles.eyebrow}>{eyebrow}</span>
      <h3>{title}</h3>
      <p>{description}</p>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </section>
  );
}

export function NexusWorkspaceNoAccess({
  description,
  eyebrow,
  locale,
  returnHref,
  returnLabel,
  title,
}: {
  description?: string;
  eyebrow?: string;
  locale: Locale;
  returnHref: string;
  returnLabel: string;
  title?: string;
}) {
  const text = workspaceText(locale);
  return (
    <NexusWorkspaceState
      actions={
        <NexusWorkspaceLinkButton href={returnHref}>
          {returnLabel}
        </NexusWorkspaceLinkButton>
      }
      description={description ?? text.noAccessDescription}
      eyebrow={eyebrow ?? text.noAccessEyebrow}
      title={title ?? text.noAccessTitle}
      tone="danger"
    />
  );
}
