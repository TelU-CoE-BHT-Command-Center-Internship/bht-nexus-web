import Link from "next/link";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
} from "react";
import styles from "@/components/workspace/workspace-elements.module.css";
import { workspaceText } from "@/components/workspace/workspace-text";
import type { Locale } from "@/i18n/locales";

type NexusWorkspaceButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  tone?: "danger" | "primary" | "secondary";
};

type NexusWorkspaceBackLinkProps = {
  href: string;
  label: string;
};

type NexusWorkspaceCardProps = {
  actions?: ReactNode;
  children: ReactNode;
  description?: string;
  title?: string;
};

type NexusWorkspaceFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  hint?: string;
  label: string;
};

type NexusWorkspaceLinkButtonProps = {
  children: ReactNode;
  className?: string;
  external?: boolean;
  href: string;
  tone?: "primary" | "secondary";
};

type NexusWorkspaceNoticeProps = {
  children: ReactNode;
  tone?: "danger" | "info" | "success";
};

type NexusWorkspaceEmptyStateProps = {
  actions?: ReactNode;
  description: string;
  locale: Locale;
  onResetFilters?: () => void;
  title: string;
  /** Default: `search` when there is a resettable filter, otherwise `empty`. */
  tone?: "danger" | "empty" | "search";
};

type NexusWorkspaceLoadErrorProps = {
  description: string;
  locale: Locale;
  onRetry?: () => void;
  retryLabel?: string;
  title: string;
};

type NexusWorkspaceResultMetaProps = {
  isUpdating?: boolean;
  locale: Locale;
  onResetFilters?: () => void;
  resultLabel: string;
  updatingLabel?: string;
};

function EmptyStateIcon({ tone }: { tone: "danger" | "empty" | "search" }) {
  if (tone === "danger") {
    return (
      <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
        <path d="M12 8v4.5M12 16h.01" />
        <path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" />
      </svg>
    );
  }
  if (tone === "search") {
    return (
      <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m15.5 15.5 5 5M8.5 8.5l4 4M12.5 8.5l-4 4" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M3.5 13.5 6 5.8A2 2 0 0 1 7.9 4.5h8.2A2 2 0 0 1 18 5.8l2.5 7.7" />
      <path d="M3.5 13.5h4.6l1.4 2.5h5l1.4-2.5h4.6V18a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18Z" />
    </svg>
  );
}

function ArrowBackIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M19 12H5M10 7l-5 5 5 5" />
    </svg>
  );
}

export function NexusWorkspaceBackLink({
  href,
  label,
}: NexusWorkspaceBackLinkProps) {
  return (
    <Link className={styles.backLink} href={href} prefetch={false}>
      <ArrowBackIcon />
      <span>{label}</span>
    </Link>
  );
}

export function NexusWorkspaceButton({
  children,
  className,
  tone = "secondary",
  ...props
}: NexusWorkspaceButtonProps) {
  return (
    <button
      className={`${styles.button} ${className ?? ""}`}
      data-tone={tone}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * An action that is designed but not usable yet. The button looks as designed, carries a written
 * "Soon" marker below its label, can be focused and does nothing, so no change appears saved and
 * the layout does not shift.
 */
export function NexusWorkspacePlannedButton({
  badgeClassName,
  children,
  className,
  description,
  locale,
  plannedLabel,
  tone = "secondary",
}: {
  /** For a button that shrinks to an icon on narrow screens. */
  badgeClassName?: string;
  children: ReactNode;
  className?: string;
  description?: string;
  locale: Locale;
  plannedLabel?: string;
  tone?: "danger" | "primary" | "secondary";
}) {
  const text = workspaceText(locale);
  const note = description ?? text.plannedDescription;
  return (
    <button
      aria-disabled="true"
      className={`${styles.button} ${className ?? ""}`}
      data-planned="true"
      data-tone={tone}
      onClick={(event) => event.preventDefault()}
      title={note}
      type="button"
    >
      <span className={styles.plannedContent}>{children}</span>
      <span
        aria-hidden="true"
        className={`${styles.plannedBadge} ${badgeClassName ?? ""}`}
      >
        {plannedLabel ?? text.plannedLabel}
      </span>
      <span className={styles.visuallyHidden}>. {note}.</span>
    </button>
  );
}

export function NexusWorkspaceCard({
  actions,
  children,
  description,
  title,
}: NexusWorkspaceCardProps) {
  return (
    <section className={styles.card}>
      {title || description || actions ? (
        <header className={styles.cardHeader}>
          <div>
            {title ? <h3>{title}</h3> : null}
            {description ? <p>{description}</p> : null}
          </div>
          {actions ? <div className={styles.cardActions}>{actions}</div> : null}
        </header>
      ) : null}
      <div className={styles.cardBody}>{children}</div>
    </section>
  );
}

export function NexusWorkspaceField({
  hint,
  id,
  label,
  ...props
}: NexusWorkspaceFieldProps) {
  return (
    <label className={styles.field} htmlFor={id}>
      <span>{label}</span>
      <input id={id} {...props} />
      {hint ? <small>{hint}</small> : null}
    </label>
  );
}

export function NexusWorkspaceLinkButton({
  children,
  className,
  external = false,
  href,
  tone = "secondary",
}: NexusWorkspaceLinkButtonProps) {
  if (external) {
    return (
      <a
        className={`${styles.button} ${className ?? ""}`}
        data-tone={tone}
        href={href}
        rel="noreferrer"
        target="_blank"
      >
        {children}
      </a>
    );
  }
  return (
    <Link
      className={`${styles.button} ${className ?? ""}`}
      data-tone={tone}
      href={href}
      prefetch={false}
    >
      {children}
    </Link>
  );
}

export function NexusWorkspaceNotice({
  children,
  tone = "info",
}: NexusWorkspaceNoticeProps) {
  return (
    <p aria-live="polite" className={styles.notice} data-tone={tone}>
      {children}
    </p>
  );
}

/**
 * Result count row and filter reset button. Shared by every workspace that shows a list of search
 * results.
 */
export function NexusWorkspaceResultMeta({
  isUpdating = false,
  onResetFilters,
  locale,
  resultLabel,
  updatingLabel,
}: NexusWorkspaceResultMetaProps) {
  const text = workspaceText(locale);
  return (
    <div aria-live="polite" className={styles.resultMeta}>
      <p>
        {isUpdating ? (updatingLabel ?? text.updatingResults) : resultLabel}
      </p>
      {onResetFilters ? (
        <button onClick={onResetFilters} type="button">
          {text.resetFilters}
        </button>
      ) : null}
    </div>
  );
}

/**
 * State of a list that shows no rows: no data yet, nothing matches the filter, or failed to load.
 * One view for all three, so every workspace feels the same when its list is empty.
 */
export function NexusWorkspaceEmptyState({
  actions,
  description,
  locale,
  onResetFilters,
  title,
  tone = onResetFilters ? "search" : "empty",
}: NexusWorkspaceEmptyStateProps) {
  const text = workspaceText(locale);
  return (
    <div
      className={styles.emptyState}
      data-tone={tone}
      role={tone === "danger" ? "alert" : "status"}
    >
      <span aria-hidden="true" className={styles.emptyStateIcon}>
        <EmptyStateIcon tone={tone} />
      </span>
      <strong>{title}</strong>
      <p>{description}</p>
      {actions || onResetFilters ? (
        <div className={styles.emptyStateActions}>
          {onResetFilters ? (
            <NexusWorkspaceButton onClick={onResetFilters} type="button">
              {text.resetFilters}
            </NexusWorkspaceButton>
          ) : null}
          {actions}
        </div>
      ) : null}
    </div>
  );
}

/** A list that failed to load, with a retry button. */
export function NexusWorkspaceLoadError({
  description,
  locale,
  onRetry,
  retryLabel,
  title,
}: NexusWorkspaceLoadErrorProps) {
  return (
    <NexusWorkspaceEmptyState
      actions={
        onRetry ? (
          <NexusWorkspaceButton onClick={onRetry} type="button">
            {retryLabel ?? workspaceText(locale).retry}
          </NexusWorkspaceButton>
        ) : undefined
      }
      description={description}
      locale={locale}
      title={title}
      tone="danger"
    />
  );
}

export { styles as nexusWorkspaceElementStyles };
