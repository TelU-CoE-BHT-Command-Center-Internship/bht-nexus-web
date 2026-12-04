import { LANDING_URL } from "@configs/site";
import styles from "@/components/shell/workspace-unavailable.module.css";
import { NexusWorkspaceLinkButton } from "@/components/workspace/workspace-elements";
import type { Locale } from "@/i18n/locales";
import { pageText } from "@/i18n/page-text";

/**
 * State when the server does not answer (or limits requests) while the session is checked. The user
 * is not treated as signed out and is not redirected to sign-in.
 */
export function NexusWorkspaceUnavailable({
  locale,
  reason = "unavailable",
  retryHref,
}: {
  locale: Locale;
  reason?: "rate-limited" | "unavailable";
  retryHref: string;
}) {
  const words = pageText(locale);
  const text =
    reason === "rate-limited" ? words.rateLimited : words.unavailable;

  return (
    <main className={styles.page}>
      <section
        aria-labelledby="nexus-unavailable-title"
        className={styles.card}
        role="alert"
      >
        <span aria-hidden="true" className={styles.icon}>
          !
        </span>
        <p className={styles.eyebrow}>{text.eyebrow}</p>
        <h1 id="nexus-unavailable-title">{text.title}</h1>
        <p>{text.description}</p>
        <div className={styles.actions}>
          <NexusWorkspaceLinkButton href={retryHref} tone="primary">
            {text.retry}
          </NexusWorkspaceLinkButton>
          <NexusWorkspaceLinkButton href={LANDING_URL}>
            {text.home}
          </NexusWorkspaceLinkButton>
        </div>
      </section>
    </main>
  );
}
