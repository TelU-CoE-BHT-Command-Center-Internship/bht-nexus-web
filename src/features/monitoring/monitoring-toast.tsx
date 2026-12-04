"use client";

import { MONITORING_TOAST_VISIBLE_MS } from "@configs/limits";
import { useEffect, useRef, useState } from "react";
import styles from "@/features/monitoring/monitoring.module.css";
import { monitoringDrawersText } from "@/features/monitoring/monitoring-drawers-text";
import { useLocale } from "@/i18n/use-locale";

/** Short confirmation after a successful change, without shifting page content. */
export function NexusMonitoringToast({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  const { toast: text } = monitoringDrawersText(useLocale());
  const dismiss = useRef(onDismiss);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);
  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(
      () => dismiss.current(),
      MONITORING_TOAST_VISIBLE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [paused]);

  return (
    <output
      className={styles.monitoringToast}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setPaused(false);
        }
      }}
      onFocusCapture={() => setPaused(true)}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <span aria-hidden="true" className={styles.monitoringToastIcon}>
        ✓
      </span>
      <p>{message}</p>
      <button aria-label={text.dismissLabel} onClick={onDismiss} type="button">
        ×
      </button>
    </output>
  );
}
