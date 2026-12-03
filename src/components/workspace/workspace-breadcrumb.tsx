import Link from "next/link";
import { Fragment } from "react";
import styles from "@/components/workspace/workspace-breadcrumb.module.css";
import { workspaceText } from "@/components/workspace/workspace-text";
import type { Locale } from "@/i18n/locales";

export type NexusWorkspaceBreadcrumbTrail = {
  href: string;
  label: string;
};

type NexusWorkspaceBreadcrumbProps = {
  current: string;
  locale: Locale;
  onNavigate?: (href: string) => void;
  trail: readonly NexusWorkspaceBreadcrumbTrail[];
};

function ChevronRightIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 16 16">
      <path d="m6 3.5 4.5 4.5L6 12.5" />
    </svg>
  );
}

/**
 * Location trail for workspace child pages. A page holding unsaved changes can use `onNavigate` to
 * ask for confirmation first without creating a second link pattern.
 */
export function NexusWorkspaceBreadcrumb({
  current,
  locale,
  onNavigate,
  trail,
}: NexusWorkspaceBreadcrumbProps) {
  return (
    <nav
      aria-label={workspaceText(locale).breadcrumbLabel}
      className={styles.breadcrumb}
    >
      {trail.map((step) => (
        <Fragment key={step.href}>
          <Link
            href={step.href}
            onClick={
              onNavigate
                ? (event) => {
                    event.preventDefault();
                    onNavigate(step.href);
                  }
                : undefined
            }
            prefetch={false}
          >
            {step.label}
          </Link>
          <span aria-hidden="true" className={styles.separator}>
            <ChevronRightIcon />
          </span>
        </Fragment>
      ))}
      <span aria-current="page" className={styles.current}>
        {current}
      </span>
    </nav>
  );
}
