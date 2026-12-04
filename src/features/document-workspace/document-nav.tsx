"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "@/features/document-workspace/document-nav.module.css";
import { documentWorkspaceText } from "@/features/document-workspace/document-workspace-text";
import type { Locale } from "@/i18n/locales";
import { workspaceHref } from "@/lib/nexus-routes";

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
