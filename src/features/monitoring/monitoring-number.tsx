"use client";

import { COUNT_UP_DURATION_MS } from "@configs/limits";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "@/features/monitoring/monitoring.module.css";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";

type MonitoringNumberProps = {
  /** Replacement text when the value is not known yet. */
  fallback?: string;
  fractionDigits?: number;
  signDisplay?: Intl.NumberFormatOptions["signDisplay"];
  suffix?: string;
  value: number | null;
};

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

function formatValue(
  value: number,
  fractionDigits: number,
  signDisplay: Intl.NumberFormatOptions["signDisplay"],
  locale: Locale,
) {
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    maximumFractionDigits: fractionDigits,
    minimumFractionDigits: fractionDigits,
    signDisplay,
  }).format(value);
}

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * A hidden tab holds back animation frames, so the count could stop at an intermediate number. A
 * page loaded in the background therefore shows the final number at once.
 */
function isHidden() {
  return (
    typeof document !== "undefined" && document.visibilityState === "hidden"
  );
}

/**
 * Metric number that counts up to its final value when first visible and when the value changes.
 * The final value is rendered first so server and client agree; the animation starts after mount.
 * Screen readers get the final value at once, and `prefers-reduced-motion` shows it without
 * animation.
 */
export function MonitoringNumber({
  fallback = "—",
  fractionDigits = 0,
  signDisplay = "auto",
  suffix,
  value,
}: MonitoringNumberProps) {
  const locale = useLocale();
  const [running, setRunning] = useState<number | null>(null);
  /**
   * The number currently visible. It is the starting point of the next animation, not the previous
   * target, so a re-run effect continues from what is shown and never cancels the first count.
   */
  const shown = useRef<number | null>(null);
  const frame = useRef<number | null>(null);

  useIsomorphicLayoutEffect(() => {
    if (value === null) {
      shown.current = null;
      setRunning(null);
      return;
    }

    if (prefersReducedMotion() || isHidden()) {
      shown.current = value;
      setRunning(null);
      return;
    }

    const start = shown.current ?? 0;

    if (start === value) {
      shown.current = value;
      setRunning(null);
      return;
    }

    const startedAt = performance.now();
    shown.current = start;
    setRunning(start);

    const step = (now: number) => {
      const progress = Math.min((now - startedAt) / COUNT_UP_DURATION_MS, 1);
      const eased = 1 - (1 - progress) ** 3;
      if (progress < 1) {
        shown.current = start + (value - start) * eased;
        setRunning(shown.current);
        frame.current = requestAnimationFrame(step);
        return;
      }
      // When done, the number becomes one plain text node again so copying text does not carry
      // intermediate values.
      shown.current = value;
      setRunning(null);
    };

    frame.current = requestAnimationFrame(step);
    /* Safeguard when animation frames are held back: the final number still appears. */
    const settle = window.setTimeout(() => {
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      shown.current = value;
      setRunning(null);
    }, COUNT_UP_DURATION_MS + 200);

    return () => {
      window.clearTimeout(settle);
      if (frame.current !== null) cancelAnimationFrame(frame.current);
    };
  }, [value]);

  if (value === null) {
    return <span>{fallback}</span>;
  }

  const finalLabel = `${formatValue(value, fractionDigits, signDisplay, locale)}${suffix ?? ""}`;

  if (running === null) {
    return <span>{finalLabel}</span>;
  }

  return (
    <span>
      <span aria-hidden="true">
        {`${formatValue(running, fractionDigits, signDisplay, locale)}${suffix ?? ""}`}
      </span>
      <span className={styles.visuallyHidden}>{finalLabel}</span>
    </span>
  );
}
