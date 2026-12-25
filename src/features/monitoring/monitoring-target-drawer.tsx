"use client";

import {
  EARLIEST_RECORD_YEAR,
  MONITORING_PERIOD_MAX_YEAR,
} from "@configs/limits";
import { type FormEvent, useMemo, useState } from "react";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceFormField } from "@/components/workspace/workspace-form-field";
import { formatAuditTimestamp } from "@/components/workspace/workspace-format";
import { useNexusWorkspaceUnsavedChanges } from "@/components/workspace/workspace-unsaved-changes";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import { parseTypedNumber } from "@/lib/typed-number";
import { useNexusClusterScope } from "@/shared/cluster-scope/cluster-scope";
import type { NexusKmIndicatorId } from "@/shared/content/nexus-km-indicators";
import {
  kmCategoryLabel,
  kmIndicatorLabel,
} from "@/shared/official-records/monitoring-core-text";
import {
  nexusCategoryEvaluations,
  nexusMonitoredCategories,
} from "@/shared/official-records/monitoring-evaluation";
import styles from "./monitoring.module.css";
import {
  type MonitoringDrawersText,
  monitoringDrawersText,
} from "./monitoring-drawers-text";
import { useNexusMonitoringSession } from "./monitoring-session";
import {
  type NexusIndicatorTargetVersion,
  nexusCurrentTargetVersion,
  nexusTargetDisplay,
  nexusTargetHistory,
} from "./monitoring-targets";

type TargetDrawerMode = "period" | "targets";
type TargetDrawerText = MonitoringDrawersText["targetDrawer"];

const NO_COPY = "none";

function parseTarget(
  value: string,
  composite: boolean,
  allowDecimal: boolean,
  text: TargetDrawerText,
  locale: Locale,
) {
  const trimmed = value.trim();
  if (!trimmed) return { empty: true as const, literal: null, value: null };
  if (composite) {
    const match = /^(\d+)\s*\/\s*(\d+)M$/i.exec(trimmed);
    const count = match ? Number(match[1]) : Number.NaN;
    const value = match ? Number(match[2]) : Number.NaN;
    if (
      !Number.isSafeInteger(count) ||
      !Number.isSafeInteger(value) ||
      value <= 0
    ) {
      return {
        empty: false as const,
        error: text.compositeFormatError,
      };
    }
    return {
      empty: false as const,
      literal: `${count}/${value}M`,
      value: null,
    };
  }
  const numeric = parseTypedNumber(trimmed, locale);
  const isValidNumber = allowDecimal
    ? Number.isFinite(numeric)
    : Number.isSafeInteger(numeric);
  if (!isValidNumber) {
    return {
      empty: false as const,
      error: allowDecimal ? text.numberError : text.integerError,
    };
  }
  return { empty: false as const, literal: null, value: numeric };
}

function versionOrigin(
  version: NexusIndicatorTargetVersion,
  text: TargetDrawerText,
) {
  if (version.origin === "workbook") return version.reason;
  if (version.origin === "copied") return text.originCopied;
  return text.originManual;
}

/**
 * Managing the targets of one period and registering a new period. Every change adds a target
 * version; earlier versions stay in the history so old figures never disappear without a trace.
 */
export function NexusMonitoringTargetDrawer({
  focusIndicatorId,
  onClose,
  onPeriodAdded,
  onSaved,
  periodId,
  suggestedYear,
}: {
  /** Filled when the drawer is opened from one indicator's detail. */
  focusIndicatorId?: NexusKmIndicatorId;
  onClose: () => void;
  onPeriodAdded: (periodId: string) => void;
  onSaved: (message: string) => void;
  periodId: string;
  /** Suggested year for a new period, for example from the page address. */
  suggestedYear?: number;
}) {
  const locale = useLocale();
  const { targetDrawer: text } = monitoringDrawersText(locale);
  const { addPeriod, periods, saveTargets, targetVersions } =
    useNexusMonitoringSession();
  const [mode, setMode] = useState<TargetDrawerMode>(
    suggestedYear ? "period" : "targets",
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [reason, setReason] = useState("");
  const [query, setQuery] = useState("");
  const [showChangedOnly, setShowChangedOnly] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const { activeDivision } = useNexusClusterScope();
  const targetScopeLabel = activeDivision
    ? fill(text.scopeCluster, { name: activeDivision.name })
    : text.scopeAll;
  const latestPeriod = [...periods].sort((a, b) => b.year - a.year)[0];
  const [newYear, setNewYear] = useState(
    suggestedYear
      ? String(suggestedYear)
      : latestPeriod
        ? String(latestPeriod.year + 1)
        : "",
  );
  const [copyFrom, setCopyFrom] = useState(latestPeriod?.id ?? NO_COPY);
  const [periodReason, setPeriodReason] = useState("");
  const [periodBaseline, setPeriodBaseline] = useState({
    year: newYear,
    copyFrom,
  });

  const groups = useMemo(
    () =>
      nexusMonitoredCategories
        .map((category) => ({
          category,
          evaluations: nexusCategoryEvaluations(category).filter(
            (evaluation) =>
              !focusIndicatorId || evaluation.indicator.id === focusIndicatorId,
          ),
        }))
        .filter((group) => group.evaluations.length > 0),
    [focusIndicatorId],
  );

  const parsed = Object.entries(drafts).map(([indicatorId, value]) => {
    const num = Number(indicatorId.slice(3));
    return {
      indicatorId: indicatorId as NexusKmIndicatorId,
      parsed: parseTarget(
        value,
        indicatorId === "KM-23",
        num <= 8 || num >= 40,
        text,
        locale,
      ),
    };
  });
  const changes = parsed.flatMap((item) =>
    "value" in item.parsed && item.parsed.value !== undefined
      ? [
          {
            indicatorId: item.indicatorId,
            literal: item.parsed.literal,
            value: item.parsed.value,
          },
        ]
      : [],
  );
  const effectiveChanges = changes.filter((change) => {
    const current = nexusCurrentTargetVersion(
      targetVersions,
      periodId,
      change.indicatorId,
    );
    return !(
      current?.value === change.value && current.literal === change.literal
    );
  });
  const rowErrors = new Map(
    parsed.flatMap((item) =>
      "error" in item.parsed && item.parsed.error
        ? [[item.indicatorId, item.parsed.error] as const]
        : [],
    ),
  );
  const changedIds = new Set(
    effectiveChanges.map((change) => change.indicatorId),
  );
  const search = query.trim().toLocaleLowerCase(INTL_LOCALE[locale]);
  const visibleGroups = groups
    .map((group) => ({
      ...group,
      evaluations: group.evaluations.filter((evaluation) => {
        const id = evaluation.indicator.id;
        const indicatorLabel = kmIndicatorLabel(id, locale);
        return (
          (!showChangedOnly || changedIds.has(id)) &&
          (!search ||
            `${id} ${indicatorLabel}`
              .toLocaleLowerCase(INTL_LOCALE[locale])
              .includes(search))
        );
      }),
    }))
    .filter((group) => group.evaluations.length > 0);
  const indicatorCount = groups.reduce(
    (count, group) => count + group.evaluations.length,
    0,
  );
  const targetsDirty = Object.keys(drafts).length > 0 || reason.trim() !== "";
  const periodDirty =
    periodReason.trim() !== "" ||
    newYear !== periodBaseline.year ||
    copyFrom !== periodBaseline.copyFrom;
  const isDirty = targetsDirty || periodDirty;

  const yearNumber = Number(newYear);
  const yearError = !Number.isInteger(yearNumber)
    ? text.yearFormatError
    : yearNumber < EARLIEST_RECORD_YEAR ||
        yearNumber > MONITORING_PERIOD_MAX_YEAR
      ? fill(text.yearRangeError, {
          max: MONITORING_PERIOD_MAX_YEAR,
          min: EARLIEST_RECORD_YEAR,
        })
      : periods.some((item) => item.id === String(yearNumber))
        ? fill(text.periodExistsError, { year: yearNumber })
        : "";

  useNexusWorkspaceUnsavedChanges({
    confirmLabel: text.unsavedConfirm,
    description: text.unsavedDescription,
    isDirty,
    title: text.unsavedTitle,
  });

  const history = nexusTargetHistory(
    targetVersions,
    periodId,
    focusIndicatorId,
  );

  function requestClose() {
    if (pending) return;
    if (isDirty) {
      setDiscardOpen(true);
      return;
    }
    onClose();
  }

  function submitTargets(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setSubmitted(true);
    if (rowErrors.size > 0 || effectiveChanges.length === 0) return;
    if (!reason.trim()) return;
    setConfirmOpen(true);
  }

  async function submitPeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitted(true);
    if (pending || yearError || !periodReason.trim()) return;
    setPending(true);
    setSaveError(undefined);
    try {
      const period = await addPeriod({
        copyFromPeriodId: copyFrom === NO_COPY ? undefined : copyFrom,
        reason: periodReason.trim(),
        year: yearNumber,
      });
      setMode("targets");
      setNewYear(String(period.year + 1));
      setCopyFrom(period.id);
      setPeriodBaseline({ year: String(period.year + 1), copyFrom: period.id });
      setPeriodReason("");
      setSubmitted(false);
      onPeriodAdded(period.id);
    } catch (error: unknown) {
      setSaveError(apiErrorMessage(error, text.periodSaveError, locale));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <NexusWorkspaceDrawer
        closeLabel={text.closeLabel}
        description={
          mode === "period"
            ? text.periodDescription
            : fill(text.targetsDescription, {
                periodId,
                scope: targetScopeLabel,
              })
        }
        eyebrow={text.eyebrow}
        footer={
          <div className={styles.targetActionBar}>
            <span aria-live="polite">
              {mode === "period"
                ? fill(text.footerNewPeriod, { year: newYear || "—" })
                : fill(text.footerChangedCount, {
                    changed: effectiveChanges.length,
                    total: indicatorCount,
                  })}
            </span>
            <div>
              <NexusWorkspaceButton
                disabled={pending}
                onClick={requestClose}
                type="button"
              >
                {text.cancel}
              </NexusWorkspaceButton>
              <NexusWorkspaceButton
                disabled={
                  pending ||
                  (mode === "targets" && effectiveChanges.length === 0)
                }
                form={
                  mode === "period"
                    ? "monitoring-period-form"
                    : "monitoring-target-form"
                }
                tone="primary"
                type="submit"
              >
                {pending
                  ? text.saving
                  : mode === "period"
                    ? text.addPeriod
                    : text.saveTargets}
              </NexusWorkspaceButton>
            </div>
          </div>
        }
        onClose={requestClose}
        title={
          mode === "period"
            ? text.titleAddPeriod
            : focusIndicatorId
              ? fill(text.titleEditIndicator, { id: focusIndicatorId })
              : fill(text.titleManageTargets, { periodId })
        }
      >
        {saveError ? (
          <NexusWorkspaceNotice tone="danger">
            {fill(text.saveErrorSuffix, { error: saveError })}
          </NexusWorkspaceNotice>
        ) : null}
        {pending ? (
          <NexusWorkspaceNotice>{text.savingNotice}</NexusWorkspaceNotice>
        ) : null}
        {mode === "period" ? (
          <form
            className={styles.targetForm}
            id="monitoring-period-form"
            noValidate
            onSubmit={submitPeriod}
          >
            <div className={styles.targetContext}>
              <strong>{text.periodContextTitle}</strong>
              <span>{text.periodContextDescription}</span>
            </div>
            <NexusWorkspaceFormField
              locale={locale}
              disabled={pending}
              error={submitted ? yearError : undefined}
              hint={text.periodYearHint}
              id="monitoring-period-year"
              label={text.periodYearLabel}
              min={String(EARLIEST_RECORD_YEAR)}
              name="year"
              onChange={(event) => setNewYear(event.currentTarget.value)}
              required
              type="number"
              value={newYear}
              wide
            />
            <NexusWorkspaceFormField
              locale={locale}
              disabled={pending}
              hint={text.periodCopyHint}
              id="monitoring-period-copy"
              label={text.periodCopyLabel}
              name="copyFrom"
              onChange={(event) => setCopyFrom(event.currentTarget.value)}
              options={[
                ...[...periods]
                  .sort((a, b) => b.year - a.year)
                  .map((item) => ({
                    label: fill(text.copyFromPeriod, { periodId: item.id }),
                    value: item.id,
                  })),
                { label: text.startWithoutTargets, value: NO_COPY },
              ]}
              type="select"
              value={copyFrom}
              wide
            />
            <NexusWorkspaceFormField
              locale={locale}
              disabled={pending}
              error={
                submitted && !periodReason.trim()
                  ? text.periodReasonRequired
                  : undefined
              }
              hint={text.periodReasonHint}
              id="monitoring-period-reason"
              label={text.periodReasonLabel}
              name="periodReason"
              onChange={(event) => setPeriodReason(event.currentTarget.value)}
              required
              type="textarea"
              value={periodReason}
              wide
            />
            {!suggestedYear ? (
              <NexusWorkspaceButton
                onClick={() => {
                  setMode("targets");
                  setSubmitted(false);
                }}
                type="button"
              >
                {fill(text.backToTargets, { periodId })}
              </NexusWorkspaceButton>
            ) : null}
          </form>
        ) : (
          <form
            className={styles.targetForm}
            id="monitoring-target-form"
            noValidate
            onSubmit={submitTargets}
          >
            <div className={styles.targetContext}>
              <strong>{fill(text.periodHeading, { periodId })}</strong>
              <span>
                {fill(text.periodSubheading, { count: indicatorCount })}
              </span>
            </div>
            <p className={styles.targetHelp}>{text.targetsHelp}</p>
            {focusIndicatorId ? null : (
              <div className={styles.targetToolbar}>
                <label className={styles.targetSearch}>
                  <span>{text.searchLabel}</span>
                  <input
                    onChange={(event) => setQuery(event.currentTarget.value)}
                    placeholder={text.searchPlaceholder}
                    type="search"
                    value={query}
                  />
                </label>
                <button
                  aria-pressed={showChangedOnly}
                  className={styles.targetChangedToggle}
                  onClick={() => setShowChangedOnly((value) => !value)}
                  type="button"
                >
                  {fill(text.changedOnlyToggle, {
                    count: effectiveChanges.length,
                  })}
                </button>
                <NexusWorkspaceButton
                  onClick={() => {
                    setMode("period");
                    setSubmitted(false);
                  }}
                  type="button"
                >
                  {text.addPeriod}
                </NexusWorkspaceButton>
              </div>
            )}

            <details className={styles.targetHistory}>
              <summary>
                {fill(text.historySummary, {
                  count: history.length,
                  periodId,
                })}
              </summary>
              {history.length === 0 ? (
                <p>{text.historyEmpty}</p>
              ) : (
                <ol>
                  {history.map((version) => {
                    const previous = targetVersions.find(
                      (item) =>
                        item.periodId === version.periodId &&
                        item.indicatorId === version.indicatorId &&
                        item.version === version.version - 1,
                    );
                    return (
                      <li key={version.id}>
                        <strong>
                          {version.indicatorId} · v{version.version}
                          {previous
                            ? ` · ${nexusTargetDisplay(previous, locale)} → ${nexusTargetDisplay(version, locale)}`
                            : ` · ${nexusTargetDisplay(version, locale)}`}
                        </strong>
                        <span>
                          {version.actorName}
                          {version.recordedAt
                            ? ` · ${formatAuditTimestamp(version.recordedAt, locale)}`
                            : ""}
                          {` · ${versionOrigin(version, text)}`}
                        </span>
                        {version.origin === "workbook" ? null : (
                          <p>{version.reason}</p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </details>

            {visibleGroups.length === 0 ? (
              <NexusWorkspaceNotice>
                {text.noMatchingIndicators}
              </NexusWorkspaceNotice>
            ) : null}

            {visibleGroups.length > 0 ? (
              <div aria-hidden="true" className={styles.targetColumnHead}>
                <span>{text.columnIndicator}</span>
                <span>{text.columnCurrentTarget}</span>
                <span>{text.columnNewTarget}</span>
              </div>
            ) : null}

            {visibleGroups.map((group) => (
              <fieldset className={styles.targetGroup} key={group.category}>
                <legend>
                  {fill(text.groupLegend, {
                    category: kmCategoryLabel(group.category, locale),
                    count: group.evaluations.length,
                  })}
                </legend>
                {group.evaluations.map((evaluation) => {
                  const id = evaluation.indicator.id;
                  const indicatorLabel = kmIndicatorLabel(id, locale);
                  const current = nexusCurrentTargetVersion(
                    targetVersions,
                    periodId,
                    id,
                  );
                  const inputId = `monitoring-target-${id}`;
                  const composite = id === "KM-23";
                  const error = rowErrors.get(id);
                  return (
                    <div
                      className={styles.targetRow}
                      data-changed={changedIds.has(id) || undefined}
                      key={id}
                    >
                      <label htmlFor={inputId}>
                        <strong>{id}</strong>
                        <span>{indicatorLabel}</span>
                      </label>
                      <span className={styles.targetCurrent}>
                        <small>{text.currentLabel}</small>
                        <strong>
                          {current
                            ? nexusTargetDisplay(current, locale)
                            : text.notSet}
                        </strong>
                        {current ? (
                          <small>
                            {fill(text.versionLabel, {
                              version: current.version,
                            })}
                          </small>
                        ) : null}
                      </span>
                      <span className={styles.targetInput}>
                        <input
                          aria-describedby={
                            error ? `${inputId}-error` : undefined
                          }
                          aria-invalid={Boolean(error)}
                          aria-label={fill(text.newTargetAria, {
                            id,
                            label: indicatorLabel,
                          })}
                          disabled={pending}
                          id={inputId}
                          inputMode={composite ? "text" : "decimal"}
                          onChange={(event) => {
                            const value = event.currentTarget.value;
                            setDrafts((draftsNow) => ({
                              ...draftsNow,
                              [id]: value,
                            }));
                          }}
                          placeholder={
                            composite
                              ? text.compositePlaceholder
                              : text.newTargetPlaceholder
                          }
                          type="text"
                          value={drafts[id] ?? ""}
                        />
                        {composite ? (
                          <small className={styles.targetCompositeHint}>
                            {text.compositeHint}
                          </small>
                        ) : null}
                        {changedIds.has(id) ? (
                          <em>{text.rowReadyToSave}</em>
                        ) : null}
                        {error ? (
                          <small id={`${inputId}-error`}>{error}</small>
                        ) : null}
                      </span>
                    </div>
                  );
                })}
              </fieldset>
            ))}

            {effectiveChanges.length > 0 ? (
              <section aria-live="polite" className={styles.targetReview}>
                <strong>
                  {fill(text.reviewHeading, {
                    count: effectiveChanges.length,
                  })}
                </strong>
                <ul>
                  {effectiveChanges.map((change) => {
                    const current = nexusCurrentTargetVersion(
                      targetVersions,
                      periodId,
                      change.indicatorId,
                    );
                    return (
                      <li key={change.indicatorId}>
                        <span>{change.indicatorId}</span>
                        <span>
                          {current
                            ? nexusTargetDisplay(current, locale)
                            : text.notSet}{" "}
                          → {nexusTargetDisplay(change, locale)}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            <NexusWorkspaceFormField
              locale={locale}
              disabled={pending}
              error={
                submitted && effectiveChanges.length > 0 && !reason.trim()
                  ? text.reasonRequired
                  : undefined
              }
              hint={text.reasonHint}
              id="monitoring-target-reason"
              label={text.reasonLabel}
              name="reason"
              onChange={(event) => setReason(event.currentTarget.value)}
              required
              type="textarea"
              value={reason}
              wide
            />

            {submitted &&
            effectiveChanges.length === 0 &&
            rowErrors.size === 0 ? (
              <NexusWorkspaceNotice>
                {text.noDifferenceNotice}
              </NexusWorkspaceNotice>
            ) : null}
          </form>
        )}
      </NexusWorkspaceDrawer>

      {confirmOpen ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.confirmCancel}
          confirmLabel={text.saveTargets}
          description={fill(text.confirmDescription, {
            count: effectiveChanges.length,
            periodId,
          })}
          onCancel={() => setConfirmOpen(false)}
          onConfirm={async () => {
            if (pending) return;
            setConfirmOpen(false);
            setPending(true);
            setSaveError(undefined);
            try {
              const saved = await saveTargets({
                changes: effectiveChanges,
                periodId,
                reason: reason.trim(),
              });
              onSaved(fill(text.savedToast, { count: saved, periodId }));
            } catch (error: unknown) {
              setSaveError(
                apiErrorMessage(error, text.targetsSaveError, locale),
              );
            } finally {
              setPending(false);
            }
          }}
          title={fill(text.confirmTitle, { count: effectiveChanges.length })}
          tone="primary"
        />
      ) : null}

      {discardOpen ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={text.discardCancel}
          confirmLabel={text.discardConfirm}
          description={text.discardDescription}
          onCancel={() => setDiscardOpen(false)}
          onConfirm={() => {
            setDiscardOpen(false);
            onClose();
          }}
          title={text.unsavedTitle}
          tone="warning"
        />
      ) : null}
    </>
  );
}
