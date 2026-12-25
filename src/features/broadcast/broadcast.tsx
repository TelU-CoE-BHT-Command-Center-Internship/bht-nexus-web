"use client";

import {
  BROADCAST_HISTORY_LIMIT,
  BROADCAST_PENDING_POLL_MS,
} from "@configs/limits";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { NexusBroadcastCapabilities } from "@/components/shell/workspace-access";
import {
  NexusWorkspaceButton,
  NexusWorkspaceEmptyState,
  NexusWorkspaceLoadError,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceMetrics } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { useNexusWorkspaceNavigation } from "@/components/workspace/workspace-unsaved-changes";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE } from "@/i18n/locales";
import { workspaceHref } from "@/i18n/nexus-routes";
import { useLocale } from "@/i18n/use-locale";
import {
  type BroadcastHistory as BroadcastHistoryEntry,
  type BroadcastRecipients,
  getBroadcastRecipients,
  listBroadcasts,
} from "@/lib/api-broadcasts";
import { apiErrorMessage } from "@/lib/api-client";
import styles from "./broadcast.module.css";
import { NexusBroadcastIcon } from "./broadcast-icons";
import { NexusBroadcastStudio } from "./broadcast-studio";
import { broadcastText } from "./broadcast-text";

function BroadcastHeroIllustration() {
  return (
    <svg
      aria-hidden="true"
      className={styles.heroIllustration}
      fill="none"
      viewBox="0 0 280 150"
    >
      <path
        d="M22 118c34-4 58-22 82-48 17-18 38-30 64-32"
        stroke="#9db8e0"
        strokeDasharray="3 7"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <circle cx="22" cy="118" fill="#f3bd25" r="4.5" />
      <rect
        fill="#fff"
        height="74"
        rx="10"
        stroke="#bcd0ec"
        strokeWidth="2"
        width="112"
        x="96"
        y="58"
      />
      <path
        d="m100 64 52 38 52-38"
        stroke="#9db8e0"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path
        d="M108 122h28M108 112h18"
        stroke="#d4e1f2"
        strokeLinecap="round"
        strokeWidth="3"
      />
      <path
        d="m174 36 84-24-35 78-14-31Z"
        fill="#fff"
        stroke="#08285c"
        strokeLinejoin="round"
        strokeWidth="2.4"
      />
      <path
        d="m209 59 49-47M209 59l-3 22 17-12"
        stroke="#08285c"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2.4"
      />
      <circle cx="236" cy="104" fill="#dbe7f8" r="6" />
      <circle cx="252" cy="126" fill="#eaf1fb" r="3.5" />
    </svg>
  );
}

function BroadcastHistory({ entries }: { entries: BroadcastHistoryEntry[] }) {
  const locale = useLocale();
  const copy = broadcastText(locale).page;
  const intl = INTL_LOCALE[locale];
  const navigate = useNexusWorkspaceNavigation();
  const baseHref = workspaceHref(locale, "broadcast");

  return (
    <section
      aria-labelledby="broadcast-history-title"
      className={styles.history}
    >
      <header className={styles.historyHeader}>
        <span aria-hidden="true" className={styles.historyIcon}>
          <NexusBroadcastIcon name="clock" />
        </span>
        <div>
          <h3 id="broadcast-history-title">{copy.historyTitle}</h3>
        </div>
      </header>
      {entries.length === 0 ? (
        <NexusWorkspaceEmptyState
          description={copy.historyEmptyDescription}
          locale={locale}
          title={copy.historyEmptyTitle}
        />
      ) : (
        <ul className={styles.historyList}>
          {entries.map((entry) => (
            <li key={entry.publicId}>
              <div>
                <strong>{entry.subject || copy.historyUntitled}</strong>
                <span>
                  {entry.createdByName} ·{" "}
                  {new Date(entry.updatedAt).toLocaleString(intl)}
                </span>
                <small>
                  {entry.status === "draft"
                    ? copy.historyDraftStatus
                    : entry.summary.pendingCount > 0
                      ? fill(copy.historyPendingStatus, {
                          count:
                            entry.summary.pendingCount.toLocaleString(intl),
                        })
                      : fill(copy.historySentSummary, {
                          accepted:
                            entry.summary.acceptedCount.toLocaleString(intl),
                          failed:
                            entry.summary.failedCount.toLocaleString(intl),
                          target:
                            entry.deliveryMode === "capture"
                              ? copy.historyCaptureTarget
                              : copy.historyEmailTarget,
                          unknown:
                            entry.summary.unconfirmedCount.toLocaleString(intl),
                        })}
                </small>
              </div>
              <NexusWorkspaceButton
                onClick={() =>
                  navigate(`${baseHref}?broadcast=${entry.publicId}`)
                }
                type="button"
              >
                {entry.status === "draft"
                  ? copy.openDraftButton
                  : copy.viewResultsButton}
              </NexusWorkspaceButton>
            </li>
          ))}
        </ul>
      )}
      {entries.length === BROADCAST_HISTORY_LIMIT ? (
        <p className={styles.historyLimit}>
          {fill(copy.historyLimitNote, {
            limit: BROADCAST_HISTORY_LIMIT.toLocaleString(intl),
          })}
        </p>
      ) : null}
    </section>
  );
}

/**
 * Broadcast / Newsletter page. Recipients are counted from the same canonical member source as the
 * Members page, so emails completed there change the recipient count here.
 */
export function NexusBroadcast({
  capabilities,
  initialPublicId,
}: {
  capabilities: NexusBroadcastCapabilities;
  initialPublicId?: string;
}) {
  const locale = useLocale();
  const copy = broadcastText(locale).page;
  const intl = INTL_LOCALE[locale];
  const [data, setData] = useState<{
    recipients: BroadcastRecipients;
    history: BroadcastHistoryEntry[];
  } | null>(null);
  const [error, setError] = useState("");
  const [startedNewDraft, setStartedNewDraft] = useState(false);
  const router = useRouter();
  const loadSequence = useRef(0);
  const refresh = useCallback(() => {
    const sequence = ++loadSequence.current;
    void Promise.all([getBroadcastRecipients(), listBroadcasts()])
      .then(([recipients, history]) => {
        if (sequence === loadSequence.current) {
          setData({ recipients, history });
          setError("");
        }
      })
      .catch((caughtError) => {
        if (sequence === loadSequence.current)
          setError(
            apiErrorMessage(caughtError, copy.loadErrorFallback, locale),
          );
      });
  }, [copy.loadErrorFallback, locale]);
  useEffect(() => {
    refresh();
    return () => {
      loadSequence.current++;
    };
  }, [refresh]);
  const hasPending = data?.history.some(
    (entry) => entry.status !== "draft" && entry.summary.pendingCount > 0,
  );
  useEffect(() => {
    if (!hasPending) return;
    const timer = window.setInterval(refresh, BROADCAST_PENDING_POLL_MS);
    return () => window.clearInterval(timer);
  }, [hasPending, refresh]);
  const recipients = data?.recipients;
  const missingEmail = recipients?.missingEmailMembers.length ?? 0;

  return (
    <div className={styles.page}>
      <section aria-labelledby="broadcast-title" className={styles.hero}>
        <div className={styles.heroCopy}>
          <h2 id="broadcast-title">{copy.heroTitle}</h2>
        </div>
        <BroadcastHeroIllustration />
      </section>

      <div className={styles.content}>
        {error && !recipients ? (
          <NexusWorkspaceLoadError
            description={error}
            locale={locale}
            onRetry={refresh}
            title={copy.loadErrorTitle}
          />
        ) : !recipients ? (
          <NexusWorkspaceState
            description={copy.loadingDescription}
            eyebrow={copy.loadingEyebrow}
            title={copy.loadingTitle}
          />
        ) : (
          <>
            {error ? (
              <NexusWorkspaceNotice tone="danger">
                {fill(copy.updateErrorNotice, { error })}
              </NexusWorkspaceNotice>
            ) : null}
            <div className={styles.refreshRow}>
              <p>
                {recipients.delivery.mode === "capture"
                  ? copy.captureNotice
                  : recipients.delivery.configured
                    ? fill(copy.senderLabel, {
                        sender: recipients.delivery.sender ?? "",
                      })
                    : copy.senderNotReady}
              </p>
              <NexusWorkspaceButton onClick={refresh} type="button">
                {copy.refreshListButton}
              </NexusWorkspaceButton>
            </div>
            <NexusWorkspaceMetrics
              locale={locale}
              metrics={[
                {
                  icon: <NexusBroadcastIcon name="people" />,
                  id: "active-members",
                  label: copy.metrics.activeMembersLabel,
                  tone: "completed",
                  unit: fill(copy.metrics.activeMembersUnit, {
                    count: recipients.members.toLocaleString(intl),
                  }),
                  value: recipients.activeMembers,
                },
                {
                  icon: <NexusBroadcastIcon name="mail" />,
                  id: "email-recipients",
                  label: copy.metrics.emailRecipientsLabel,
                  tone:
                    recipients.addresses.length > 0 ? "completed" : "waiting",
                  unit: copy.metrics.emailRecipientsUnit,
                  value: recipients.addresses.length,
                },
                {
                  icon: <NexusBroadcastIcon name="alert" />,
                  id: "missing-email",
                  label: copy.metrics.missingEmailLabel,
                  tone: missingEmail > 0 ? "needs-fix" : "completed",
                  unit: copy.metrics.missingEmailUnit,
                  value: missingEmail,
                },
              ]}
            />

            {capabilities.canCompose || initialPublicId ? (
              <NexusBroadcastStudio
                canCompose={capabilities.canCompose}
                initialPublicId={initialPublicId}
                isNewDraft={startedNewDraft && !initialPublicId}
                key={initialPublicId ?? "new"}
                onNewDraft={() => {
                  // Without its number in the address, the same broadcast can be opened again.
                  setStartedNewDraft(true);
                  router.replace(workspaceHref(locale, "broadcast"));
                }}
                onSaved={refresh}
                recipients={recipients}
              />
            ) : (
              <NexusWorkspaceState
                description={copy.limitedAccessDescription}
                eyebrow={copy.limitedAccessEyebrow}
                title={copy.limitedAccessTitle}
              />
            )}

            <BroadcastHistory entries={data?.history ?? []} />
          </>
        )}
      </div>
    </div>
  );
}
