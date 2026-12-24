"use client";

import { type FormEvent, useState } from "react";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceFormField } from "@/components/workspace/workspace-form-field";
import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import { type NexusKpiValueQuarter, saveKpiValues } from "@/lib/api-kpi";
import { parseTypedNumber } from "@/lib/typed-number";
import type { NexusKmIndicatorId } from "@/shared/content/nexus-km-indicators";
import styles from "./monitoring.module.css";
import { monitoringDrawersText } from "./monitoring-drawers-text";
import { MonitoringCard } from "./monitoring-ui";

const QUARTERS: NexusKpiValueQuarter[] = ["TW1", "TW2", "TW3", "TW4", "ANNUAL"];

export function MonitoringManualValueCard({
  indicatorId,
  year,
  onSaved,
}: {
  indicatorId: NexusKmIndicatorId;
  year: number;
  onSaved: (message: string) => void;
}) {
  const locale = useLocale();
  const text = monitoringDrawersText(locale).manualValueCard;
  const [quarter, setQuarter] = useState<NexusKpiValueQuarter>("ANNUAL");
  const [rawValue, setRawValue] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const numeric = parseTypedNumber(rawValue, locale);
    if (Number.isNaN(numeric)) {
      setError(text.invalidValueError);
      return;
    }
    if (reason.trim().length < 3) {
      setError(text.shortReasonError);
      return;
    }

    setSaving(true);
    setError(undefined);
    try {
      await saveKpiValues({
        year,
        reason: reason.trim(),
        entries: [{ code: indicatorId, quarter, value: numeric }],
      });
      setRawValue("");
      setReason("");
      onSaved(
        fill(text.savedNotice, {
          code: indicatorId,
          quarter: quarter === "ANNUAL" ? text.annualOption : quarter,
        }),
      );
    } catch (err: unknown) {
      setError(apiErrorMessage(err, text.saveErrorFallback, locale));
    } finally {
      setSaving(false);
    }
  }

  return (
    <MonitoringCard
      description={text.description}
      headingId="monitoring-manual-realization"
      title={text.title}
    >
      {error ? (
        <NexusWorkspaceNotice tone="danger">{error}</NexusWorkspaceNotice>
      ) : null}
      <form className={styles.manualValueForm} onSubmit={handleSubmit}>
        <NexusWorkspaceFormField
          id="kpi-manual-quarter"
          label={text.quarterLabel}
          locale={locale}
          name="quarter"
          onChange={(e) => setQuarter(e.target.value as NexusKpiValueQuarter)}
          options={QUARTERS.map((q) => ({
            label: q === "ANNUAL" ? text.annualOption : q,
            value: q,
          }))}
          type="select"
          value={quarter}
        />

        <NexusWorkspaceFormField
          id="kpi-manual-value"
          inputMode="decimal"
          label={text.valueLabel}
          locale={locale}
          name="value"
          onChange={(e) => setRawValue(e.target.value)}
          placeholder="0"
          required
          type="text"
          value={rawValue}
        />

        <NexusWorkspaceFormField
          id="kpi-manual-reason"
          label={text.reasonLabel}
          locale={locale}
          name="reason"
          onChange={(e) => setReason(e.target.value)}
          placeholder={text.reasonPlaceholder}
          required
          type="text"
          value={reason}
        />

        <div>
          <NexusWorkspaceButton disabled={saving} type="submit">
            {saving ? text.savingLabel : text.submitLabel}
          </NexusWorkspaceButton>
        </div>
      </form>
    </MonitoringCard>
  );
}
