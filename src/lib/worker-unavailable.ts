import { fill } from "@/i18n/fill";
import { LOCALES, type Locale } from "@/i18n/locales";
import { apiErrorsText } from "@/lib/api-errors-text";

export const WORKER_UNAVAILABLE_CODE = "WORKER_UNAVAILABLE";
export const WORKER_UNAVAILABLE_EVENT = "nexus:worker-unavailable";

export type NexusWorkerName = "rag" | "scraper";

const workerLabels: Record<NexusWorkerName, string> = {
  rag: "RAG",
  scraper: "Scraper",
};

export function workerUnavailableMessage(
  worker: NexusWorkerName,
  locale: Locale = LOCALES[0],
) {
  return fill(apiErrorsText(locale).workerUnavailable, {
    worker: workerLabels[worker],
  });
}

/** Tells the global notice that the server refused a call because the worker is off. */
export function announceWorkerUnavailable(errors: unknown) {
  if (typeof window === "undefined") return;
  const worker =
    typeof errors === "object" && errors !== null
      ? (errors as { worker?: unknown }).worker
      : undefined;
  if (worker !== "rag" && worker !== "scraper") return;
  window.dispatchEvent(
    new CustomEvent<NexusWorkerName>(WORKER_UNAVAILABLE_EVENT, {
      detail: worker,
    }),
  );
}
