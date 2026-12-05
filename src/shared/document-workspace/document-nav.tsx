"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/i18n/locales";
import { workspaceHref } from "@/i18n/nexus-routes";
import styles from "@/shared/document-workspace/document-nav.module.css";
import { documentWorkspaceText } from "@/shared/document-workspace/document-workspace-text";

const NAV_SECTIONS = [
  { address: "documents", key: "library" },
  { address: "ask-documents", key: "qa" },
  { address: "extraction", key: "extraction" },
] as const;

export function NexusDocumentNav({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const content = documentWorkspaceText(locale).nav;

  return (
    <nav aria-label={content.label} className={styles.nav}>
      {NAV_SECTIONS.map((section) => {
        const href = workspaceHref(locale, section.address);
        return (
          <Link
            aria-current={pathname === href ? "page" : undefined}
            className={styles.link}
            data-active={pathname === href}
            href={href}
            key={href}
            prefetch={false}
          >
            {content.items[section.key]}
          </Link>
        );
      })}
    </nav>
  );
}
