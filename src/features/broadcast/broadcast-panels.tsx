"use client";

import { BROADCAST_MEMBER_LIST_LIMIT } from "@configs/limits";
import Link from "next/link";
import type { ReactNode } from "react";
import { useNexusWorkspaceNavigation } from "@/components/workspace/workspace-unsaved-changes";
import styles from "@/features/broadcast/broadcast.module.css";
import { NexusBroadcastIcon } from "@/features/broadcast/broadcast-icons";
import type {
  BroadcastCheckId,
  BroadcastCheckStatus,
  BroadcastReadiness,
  BroadcastRecipientMember,
  BroadcastRecipientSummary,
} from "@/features/broadcast/broadcast-model";
import { broadcastText } from "@/features/broadcast/broadcast-text";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { workspaceHref } from "@/lib/nexus-routes";

type BroadcastPanelProps = {
  action?: ReactNode;
  children: ReactNode;
  description?: string;
  headingId: string;
  step: number;
  title: string;
};

function BroadcastPanel({
  action,
  children,
  description,
  headingId,
  step,
  title,
}: BroadcastPanelProps) {
  return (
    <section aria-labelledby={headingId} className={styles.panel}>
      <header className={styles.panelHeader}>
        <span aria-hidden="true" className={styles.panelStep}>
          {step}
        </span>
        <div className={styles.panelHeading}>
          <h3 id={headingId} tabIndex={-1}>
            {title}
          </h3>
          {description ? <p>{description}</p> : null}
        </div>
        {action}
      </header>
      <div className={styles.panelBody}>{children}</div>
    </section>
  );
}

function MemberLinks({
  members,
}: {
  members: readonly BroadcastRecipientMember[];
}) {
  const locale = useLocale();
  const text = broadcastText(locale);
  const copy = text.panels.recipients;
  const intl = INTL_LOCALE[locale];
  const navigate = useNexusWorkspaceNavigation();
  const membersBaseHref = workspaceHref(locale, "members");
  const memberHref = (memberId: string) =>
    `${membersBaseHref}?member=${encodeURIComponent(memberId)}`;
  const shown = members.slice(0, BROADCAST_MEMBER_LIST_LIMIT);
  const remaining = members.length - shown.length;

  return (
    <ul className={styles.memberList}>
      {shown.map((member) => {
        const href = memberHref(member.memberId);
        return (
          <li key={member.memberId}>
            <span className={styles.memberName}>{member.name}</span>
            <Link
              aria-label={fill(copy.completeAria, { name: member.name })}
              className={styles.memberAction}
              href={href}
              onNavigate={(event) => {
                event.preventDefault();
                navigate(href);
              }}
              prefetch={false}
            >
              {copy.completeButton}
            </Link>
          </li>
        );
      })}
      {remaining > 0 ? (
        <li className={styles.memberMore}>
          <span>
            {fill(copy.moreMembers, {
              count: remaining.toLocaleString(intl),
            })}
          </span>
          <Link
            className={styles.memberAction}
            href={membersBaseHref}
            onNavigate={(event) => {
              event.preventDefault();
              navigate(membersBaseHref);
            }}
            prefetch={false}
          >
            {copy.openMembersButton}
          </Link>
        </li>
      ) : null}
    </ul>
  );
}

function CoverageRing({ value }: { value: number }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  return (
    <svg aria-hidden="true" className={styles.coverageRing} viewBox="0 0 64 64">
      <circle cx="32" cy="32" r={radius} />
      <circle
        cx="32"
        cy="32"
        r={radius}
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - value / 100)}
      />
    </svg>
  );
}

export function NexusBroadcastRecipientsPanel({
  headingId,
  recipients,
}: {
  headingId: string;
  recipients: BroadcastRecipientSummary;
}) {
  const locale = useLocale();
  const copy = broadcastText(locale).panels.recipients;
  const intl = INTL_LOCALE[locale];
  const recipientCount = recipients.addresses.length;
  const missing = recipients.missingEmailMembers.length;
  const sharedAddresses =
    recipients.eligibleMembers.length - recipients.addresses.length;
  const coverage =
    recipients.activeMembers > 0
      ? Math.round(
          (recipients.eligibleMembers.length / recipients.activeMembers) * 100,
        )
      : 0;

  return (
    <BroadcastPanel
      description={copy.description}
      headingId={headingId}
      step={1}
      title={copy.title}
    >
      <div className={styles.recipientSummary}>
        <div className={styles.coverage}>
          <CoverageRing value={coverage} />
          <span aria-hidden="true">{coverage}%</span>
        </div>
        <div className={styles.recipientTotal}>
          <strong>{recipientCount.toLocaleString(intl)}</strong>
          <span>
            {copy.totalUnit}
            <small>
              {fill(copy.coverageSummary, {
                coverage: coverage.toLocaleString(intl),
                total: recipients.activeMembers.toLocaleString(intl),
              })}
            </small>
          </span>
        </div>
      </div>

      <dl className={styles.recipientRows}>
        <div data-tone="complete">
          <dt>
            <NexusBroadcastIcon name="tick" />
            {copy.hasEmailRow}
          </dt>
          <dd>{recipients.eligibleMembers.length.toLocaleString(intl)}</dd>
        </div>
        <div data-tone={missing > 0 ? "problem" : "complete"}>
          <dt>
            <NexusBroadcastIcon name="exclamation" />
            {copy.missingEmailRow}
          </dt>
          <dd>{missing.toLocaleString(intl)}</dd>
        </div>
        <div data-tone="neutral">
          <dt>
            <NexusBroadcastIcon name="minus" />
            {copy.inactiveRow}
          </dt>
          <dd>{recipients.excludedMembers.length.toLocaleString(intl)}</dd>
        </div>
      </dl>

      {sharedAddresses > 0 ? (
        <p className={styles.panelNote}>
          {fill(copy.sharedAddressesNote, {
            count: sharedAddresses.toLocaleString(intl),
          })}
        </p>
      ) : null}

      {missing > 0 ? (
        <details className={styles.memberDisclosure}>
          <summary>
            <span>
              {fill(copy.completeEmailSummary, {
                count: missing.toLocaleString(intl),
              })}
            </span>
            <NexusBroadcastIcon name="chevronDown" />
          </summary>
          <p>{copy.completeEmailHint}</p>
          <MemberLinks members={recipients.missingEmailMembers} />
        </details>
      ) : null}

      {recipients.members === 0 ? (
        <p className={styles.panelNote}>{copy.noMembersNote}</p>
      ) : null}

      <p className={styles.panelFootnote}>{copy.footnote}</p>
    </BroadcastPanel>
  );
}

const checkIcons: Record<
  BroadcastCheckStatus,
  "dots" | "exclamation" | "tick"
> = {
  complete: "tick",
  pending: "dots",
  problem: "exclamation",
};

export function NexusBroadcastChecklistPanel({
  headingId,
  onResolve,
  readiness,
}: {
  headingId: string;
  onResolve: (checkId: BroadcastCheckId) => void;
  readiness: BroadcastReadiness;
}) {
  const locale = useLocale();
  const copy = broadcastText(locale).panels.checklist;
  const intl = INTL_LOCALE[locale];
  const checkStatusLabels: Record<BroadcastCheckStatus, string> = {
    complete: copy.statusComplete,
    pending: copy.statusPending,
    problem: copy.statusProblem,
  };
  const checkActions: Partial<Record<BroadcastCheckId, string>> = copy.actions;
  const total = readiness.checks.length;

  return (
    <BroadcastPanel
      description={copy.description}
      headingId={headingId}
      step={2}
      title={copy.title}
    >
      <div
        className={styles.checkSummary}
        data-ready={readiness.isReady || undefined}
      >
        <p aria-live="polite">
          <strong>
            {readiness.completeCount}/{total}
          </strong>
          <span>
            {readiness.isReady
              ? copy.readySummary
              : fill(copy.pendingSummary, {
                  remaining: (total - readiness.completeCount).toLocaleString(
                    intl,
                  ),
                })}
          </span>
        </p>
        <div aria-hidden="true" className={styles.checkProgress}>
          <span
            style={{ width: `${(readiness.completeCount / total) * 100}%` }}
          />
        </div>
      </div>
      <ul className={styles.checkList}>
        {readiness.checks.map((check) => (
          <li data-status={check.status} key={check.id}>
            <span aria-hidden="true" className={styles.checkIcon}>
              <NexusBroadcastIcon name={checkIcons[check.status]} />
            </span>
            <span className={styles.checkCopy}>
              <strong>
                <span className={styles.visuallyHidden}>
                  {checkStatusLabels[check.status]}:{" "}
                </span>
                {check.label}
              </strong>
              <small>{check.detail}</small>
            </span>
            {check.status !== "complete" && checkActions[check.id] ? (
              <button
                className={styles.checkAction}
                onClick={() => onResolve(check.id)}
                type="button"
              >
                {checkActions[check.id]}
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </BroadcastPanel>
  );
}
