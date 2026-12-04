"use client";

import { WORKER_NOTICE_VISIBLE_MS } from "@configs/limits";
import { useEffect, useState } from "react";
import styles from "@/components/workspace/worker-notice.module.css";
import { workspaceText } from "@/components/workspace/workspace-text";
import { useLocale } from "@/i18n/use-locale";
import {
  type NexusWorkerName,
  WORKER_UNAVAILABLE_EVENT,
  workerUnavailableMessage,
} from "@/lib/worker-unavailable";

/** Short top-right notice when RAG or Scraper is called while the worker is off. */
export function NexusWorkerNotice() {
  const locale = useLocale();
  const text = workspaceText(locale);
  const [notice, setNotice] = useState<{
    id: number;
    worker: NexusWorkerName;
  } | null>(null);

  useEffect(() => {
    let counter = 0;
    const onUnavailable = (event: Event) => {
      counter += 1;
      setNotice({
        id: counter,
        worker: (event as CustomEvent<NexusWorkerName>).detail,
      });
    };
    window.addEventListener(WORKER_UNAVAILABLE_EVENT, onUnavailable);
    return () =>
      window.removeEventListener(WORKER_UNAVAILABLE_EVENT, onUnavailable);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(
      () => setNotice(null),
      WORKER_NOTICE_VISIBLE_MS,
    );
    return () => window.clearTimeout(timer);
  }, [notice]);

  if (!notice) return null;

  return (
    <output className={styles.notice} key={notice.id}>
      <span aria-hidden="true" className={styles.icon}>
        !
      </span>
      <p>{workerUnavailableMessage(notice.worker, locale)}</p>
      <button
        aria-label={text.closeNotice}
        onClick={() => setNotice(null)}
        type="button"
      >
        ×
      </button>
    </output>
  );
}
