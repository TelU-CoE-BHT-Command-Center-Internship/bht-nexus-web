import type { Metadata } from "next";
import { inter } from "@/app/fonts";
import styles from "@/components/shell/workspace-unavailable.module.css";
import { NexusWorkspaceLinkButton } from "@/components/workspace/workspace-elements";
import { LOCALES } from "@/i18n/locales";
import { workspaceHome } from "@/i18n/nexus-routes";
import { pageText } from "@/i18n/page-text";
import "./globals.css";

export const metadata: Metadata = {
  title: `${pageText("id").notFound.title} | BHT Nexus`,
};

// An address outside the workspace has no language and no layout, so both languages stand here.
export default function GlobalNotFound() {
  return (
    <html className={inter.variable} lang="id">
      <body>
        <main className={styles.page}>
          <section className={styles.card}>
            <span aria-hidden="true" className={styles.icon}>
              !
            </span>
            <h1>
              {LOCALES.map((locale) => pageText(locale).notFound.title).join(
                " / ",
              )}
            </h1>
            {LOCALES.map((locale) => (
              <p key={locale} lang={locale}>
                {pageText(locale).notFound.description}
              </p>
            ))}
            <div className={styles.actions}>
              {LOCALES.map((locale, index) => (
                <NexusWorkspaceLinkButton
                  href={workspaceHome(locale)}
                  key={locale}
                  tone={index === 0 ? "primary" : undefined}
                >
                  <span lang={locale}>
                    {pageText(locale).common.returnToWorkspace}
                  </span>
                </NexusWorkspaceLinkButton>
              ))}
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
