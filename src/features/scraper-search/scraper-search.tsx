"use client";

import {
  COLLECTION_DEFAULT_PAGE_SIZE,
  COLLECTION_JOBS_FETCH_LIMIT,
  COLLECTION_PAGE_SIZES,
  COLLECTION_POLL_IDLE_MS,
  COLLECTION_POLL_RETRY_MS,
  COLLECTION_POLL_RUNNING_MS,
} from "@configs/limits";
import {
  type FormEvent,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { NexusCollectionCapabilities } from "@/components/shell/workspace-access";
import { NexusTablePagination } from "@/components/workspace/table-pagination";
import { NexusWorkspaceSearch } from "@/components/workspace/workspace-controls";
import { NexusWorkspaceDrawer } from "@/components/workspace/workspace-drawer";
import {
  NexusWorkspaceButton,
  NexusWorkspaceCard,
  NexusWorkspaceEmptyState,
  NexusWorkspaceField,
  NexusWorkspaceLinkButton,
  NexusWorkspaceLoadError,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import {
  formatTimestamp,
  normalizeWorkspaceSearch,
} from "@/components/workspace/workspace-format";
import { NexusWorkspaceIconPaths } from "@/components/workspace/workspace-icons";
import { NexusWorkspaceInfoHint } from "@/components/workspace/workspace-info-hint";
import {
  NexusWorkspaceMetrics,
  NexusWorkspacePage,
} from "@/components/workspace/workspace-page";
import {
  NexusWorkspaceMobileCard,
  type NexusWorkspaceRecordColumn,
  NexusWorkspaceRecordTable,
  NexusWorkspaceTableBadge,
  NexusWorkspaceTablePrimary,
  NexusWorkspaceTableSignal,
  NexusWorkspaceTableText,
} from "@/components/workspace/workspace-records";
import {
  type NexusSelectConfig,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import { NexusWorkspaceTableSection } from "@/components/workspace/workspace-table";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE } from "@/i18n/locales";
import { workspaceHref } from "@/i18n/nexus-routes";
import { useLocale } from "@/i18n/use-locale";
import { ApiRequestError, apiErrorMessage } from "@/lib/api-client";
import {
  createJob,
  getJob,
  type JobAttemptRecord,
  type JobRecord,
  listJobAttempts,
  listJobs,
  retryJob,
  syncReviewCasesFromJob,
} from "@/lib/api-jobs";
import { getAutomationStatusLabel } from "@/shared/automation-status/automation-status-content";
import { NexusMemberContext } from "@/shared/members/member-context";
import { isValidScraperPersonName } from "@/shared/members/member-identity";
import {
  collectionMemberBindingMatches,
  collectionProfileMatchesSource,
  createCollectionMemberBinding,
} from "./collection-identity";
import styles from "./scraper-search.module.css";
import type { CollectionJob, CollectionSource } from "./scraper-search-content";
import {
  type ScraperSearchText,
  scraperSearchText,
} from "./scraper-search-text";

export type NexusCollectionRequest = {
  memberId?: string;
  memberName?: string;
  scholarUrl?: string;
  sintaUrl?: string;
};

/**
 * Each job carries only one profile (SINTA or Scholar), while the same researcher may end up with
 * both once the cross-source resolver finds the counterpart. The cell is empty until the profile is
 * known, then follows the same profile link pattern as the Members directory.
 */
function ProfileLinkCell({
  source,
  text,
  url,
}: {
  source: CollectionSource;
  text: ScraperSearchText;
  url?: string;
}) {
  if (!url) {
    return (
      <NexusWorkspaceTableText>
        {text.table.noProfileYet}
      </NexusWorkspaceTableText>
    );
  }
  const sourceLabel =
    source === "sinta" ? text.sources.sintaShort : text.sources.scholarShort;
  return (
    <a
      aria-label={fill(text.table.openProfileAria, { source: sourceLabel })}
      href={url}
      rel="noreferrer"
      target="_blank"
    >
      {text.table.openProfile}
    </a>
  );
}

function CollectionIcon({ name }: { name: "check" | "clock" | "search" }) {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <NexusWorkspaceIconPaths name={name} />
    </svg>
  );
}

/** Result of sending a job's candidates to Review during this visit. */
type CollectionReviewSync = {
  createdCount: number;
  firstReviewCaseId?: string;
};

const pollDelayMs = (status: JobRecord["status"]) =>
  status === "running" ? COLLECTION_POLL_RUNNING_MS : COLLECTION_POLL_IDLE_MS;

const inProgressStatuses: ReadonlySet<string> = new Set([
  "queued",
  "retrying",
  "running",
]);

/** Per-source constraints from the worker; the job message is used when the source gives none. */
function jobProgressFields(record: JobRecord) {
  const failed =
    record.status === "failed" || record.status === "failed_permanently";
  const sourceIssues = record.summary.sources
    .map((source) => source.message)
    .filter((message): message is string => Boolean(message));
  const running = inProgressStatuses.has(record.status);
  return {
    failureReason:
      sourceIssues.length > 0
        ? sourceIssues.join(". ")
        : failed
          ? record.progressMessage
          : undefined,
    progress: running ? record.progress : undefined,
    progressNote: running ? record.progressMessage : undefined,
  };
}

/**
 * `inputValue` has different shapes by `inputKind`: "combined_profile" stores JSON {name, sintaUrl,
 * scholarUrl} (see resolveJobInput in job.service.ts), while older jobs hold one raw URL. Both are
 * handled so old history still shows.
 *
 * ponytail: the candidate count is always 0 for history records because the job listing does not
 * return it and a per-row sync-from-job call would be N+1. Raise it here if the API ever returns a
 * per-job count.
 */
function parseJobInput(record: JobRecord) {
  if (record.inputKind === "combined_profile") {
    try {
      const parsed = JSON.parse(record.inputValue) as {
        name?: string;
        scholarUrl?: string;
        sintaUrl?: string;
      };
      return {
        name: parsed.name,
        scholarUrl: parsed.scholarUrl,
        sintaUrl: parsed.sintaUrl,
      };
    } catch {
      return {};
    }
  }
  if (
    record.inputKind === "sinta_profile_url" ||
    record.inputKind === "sinta_url"
  ) {
    return { sintaUrl: record.inputValue };
  }
  if (
    record.inputKind === "scholar_profile_url" ||
    record.inputKind === "scholar_url"
  ) {
    return { scholarUrl: record.inputValue };
  }
  return {};
}

function jobRecordToCollectionJob(
  record: JobRecord,
  locale: ReturnType<typeof useLocale>,
  text: ScraperSearchText,
): CollectionJob {
  const parsedInput = parseJobInput(record);
  const sintaUrl = parsedInput.sintaUrl;
  const scholarUrl = parsedInput.scholarUrl;
  const source: CollectionSource = sintaUrl ? "sinta" : "scholar";
  const sourceLabel = text.sources[source];

  return {
    candidates: [],
    ...jobProgressFields(record),
    fullName:
      record.normalizedName ?? parsedInput.name ?? text.table.unknownName,
    id: record.publicId,
    profileUrl: sintaUrl ?? scholarUrl ?? "",
    scholarUrl,
    sintaUrl,
    source,
    sourceLabel,
    status: record.status,
    statusLabel: getAutomationStatusLabel(locale, record.status),
    submittedAt: record.createdAt,
    submittedAtLabel: formatTimestamp(record.createdAt),
  };
}

function statusTone(status: CollectionJob["status"], hasIssue = false) {
  if (status === "succeeded")
    return hasIssue ? ("waiting" as const) : ("success" as const);
  if (status === "failed" || status === "failed_permanently")
    return "danger" as const;
  if (status === "running") return "info" as const;
  return "waiting" as const;
}

export function NexusScraperSearch({
  canOpenReviews,
  capabilities,
  initialRequest,
}: {
  /** The Review queue can be opened by this account. */
  canOpenReviews: boolean;
  capabilities: NexusCollectionCapabilities;
  initialRequest?: NexusCollectionRequest;
}) {
  const locale = useLocale();
  const text = scraperSearchText(locale);
  const intlLocale = INTL_LOCALE[locale];
  const attemptSourceLabels: Record<string, string> = {
    google_scholar: text.sources.scholar,
    scholar: text.sources.scholar,
    sinta: text.sources.sinta,
  };
  const pageSizeConfig = useMemo<NexusSelectConfig>(() => {
    const [firstSize, ...restSizes] = COLLECTION_PAGE_SIZES;
    return {
      defaultValue: COLLECTION_DEFAULT_PAGE_SIZE,
      id: "collection-page-size",
      label: text.pagination.pageSizeLabel,
      options: [
        {
          label: fill(text.pagination.pageSizeOption, { size: firstSize }),
          value: firstSize,
        },
        ...restSizes.map((size) => ({
          label: fill(text.pagination.pageSizeOption, { size }),
          value: size,
        })),
      ],
    };
  }, [text.pagination.pageSizeLabel, text.pagination.pageSizeOption]);
  const columns = useMemo<readonly NexusWorkspaceRecordColumn[]>(
    () => [
      { id: "primary", label: text.table.columns.primary, primary: true },
      { id: "sinta", label: text.table.columns.sinta },
      { id: "scholar", label: text.table.columns.scholar },
      { id: "status", label: text.table.columns.status },
      { id: "result", label: text.table.columns.result },
      { id: "submitted", label: text.table.columns.submitted },
      { id: "action", label: text.table.columns.action },
    ],
    [text.table.columns],
  );

  const [jobs, setJobs] = useState<CollectionJob[]>([]);
  const [jobsTotal, setJobsTotal] = useState<number | null>(null);
  const [isLoadingJobs, setIsLoadingJobs] = useState(true);
  const [loadJobsError, setLoadJobsError] = useState<string | null>(null);
  const [jobsRequest, setJobsRequest] = useState(0);
  const [reviewSyncs, setReviewSyncs] = useState<
    Record<string, CollectionReviewSync>
  >({});
  const [busyJobIds, setBusyJobIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  // Status polling stops when the page is left.
  const isMounted = useRef(true);
  const polledJobIds = useRef(new Set<string>());
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  const reviewHref = canOpenReviews
    ? workspaceHref(locale, "reviews")
    : undefined;

  // biome-ignore lint/correctness/useExhaustiveDependencies: jobsRequest only changes when the user retries
  useEffect(() => {
    let cancelled = false;
    listJobs({ kind: "scraper", limit: COLLECTION_JOBS_FETCH_LIMIT })
      .then((result) => {
        if (cancelled) return;
        const fetched = result.data.map((record) =>
          jobRecordToCollectionJob(record, locale, text),
        );
        setJobs((current) => [
          ...current.filter((job) => job.id.startsWith("local-")),
          ...fetched,
        ]);
        setJobsTotal(result.meta.total);
        setLoadJobsError(null);
        for (const record of result.data) {
          if (inProgressStatuses.has(record.status)) {
            void pollJob(record.publicId);
          }
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadJobsError(
          apiErrorMessage(error, text.table.loadErrorFallback, locale),
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoadingJobs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [jobsRequest]);
  const retryLoadJobs = () => {
    setIsLoadingJobs(true);
    setJobsRequest((request) => request + 1);
  };
  const resetHistoryFilters = () => {
    setHistoryQuery("");
    setHistorySource("all");
    setHistoryStatus("all");
    setCurrentPage(1);
  };
  const requestedMemberName = initialRequest?.memberName?.trim() || undefined;
  const initialMemberName = initialRequest?.memberId
    ? requestedMemberName
    : undefined;
  const [name, setName] = useState(initialMemberName ?? "");
  const [sintaUrl, setSintaUrl] = useState(initialRequest?.sintaUrl ?? "");
  const [scholarUrl, setScholarUrl] = useState(
    initialRequest?.scholarUrl ?? "",
  );
  const initialMemberBinding = createCollectionMemberBinding({
    memberId: initialRequest?.memberId,
    memberName: initialMemberName,
    profileUrl: initialRequest?.sintaUrl,
    source: "sinta",
  });
  const activeMemberBinding = collectionMemberBindingMatches(
    initialMemberBinding,
    { memberName: name, profileUrl: sintaUrl, source: "sinta" },
  )
    ? initialMemberBinding
    : undefined;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    message: string;
    tone: "danger" | "success";
  } | null>(null);
  const [attemptsJobId, setAttemptsJobId] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<JobAttemptRecord[]>([]);
  const [isLoadingAttempts, setIsLoadingAttempts] = useState(false);
  const [attemptsError, setAttemptsError] = useState<string | null>(null);

  useEffect(() => {
    if (attemptsJobId === null) return;
    let cancelled = false;
    setIsLoadingAttempts(true);
    setAttemptsError(null);
    listJobAttempts(attemptsJobId)
      .then((result) => {
        if (!cancelled) setAttempts(result.data);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setAttemptsError(
          apiErrorMessage(error, text.attempts.loadErrorFallback, locale),
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoadingAttempts(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attemptsJobId, locale, text.attempts.loadErrorFallback]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSizeValue, setPageSizeValue] = useState(
    COLLECTION_DEFAULT_PAGE_SIZE,
  );
  const [historyQuery, setHistoryQuery] = useState("");
  const deferredHistoryQuery = useDeferredValue(historyQuery);
  const [historySource, setHistorySource] = useState("all");
  const [isHistorySourceOpen, setIsHistorySourceOpen] = useState(false);
  const [historyStatus, setHistoryStatus] = useState("all");
  const [isHistoryStatusOpen, setIsHistoryStatusOpen] = useState(false);
  const historySourceConfig = useMemo<NexusSelectConfig>(
    () => ({
      defaultValue: "all",
      id: "collection-history-source",
      label: text.filters.sourceLabel,
      options: [
        {
          label: text.filters.allSources,
          value: "all",
        },
        { label: text.sources.sinta, value: "sinta" },
        { label: text.sources.scholar, value: "scholar" },
      ],
    }),
    [
      text.filters.allSources,
      text.filters.sourceLabel,
      text.sources.scholar,
      text.sources.sinta,
    ],
  );
  const historyStatusConfig = useMemo<NexusSelectConfig>(
    () => ({
      defaultValue: "all",
      id: "collection-history-status",
      label: text.filters.statusLabel,
      options: [
        {
          label: text.filters.allStatuses,
          value: "all",
        },
        {
          label: getAutomationStatusLabel(locale, "succeeded"),
          tone: "completed",
          value: "succeeded",
        },
        {
          label: getAutomationStatusLabel(locale, "running"),
          tone: "waiting",
          value: "running",
        },
        {
          label: getAutomationStatusLabel(locale, "queued"),
          tone: "neutral",
          value: "queued",
        },
        {
          label: getAutomationStatusLabel(locale, "retrying"),
          tone: "needs-fix",
          value: "retrying",
        },
        {
          label: getAutomationStatusLabel(locale, "failed"),
          tone: "needs-fix",
          value: "failed",
        },
        {
          label: getAutomationStatusLabel(locale, "failed_permanently"),
          tone: "needs-fix",
          value: "failed_permanently",
        },
      ],
    }),
    [locale, text.filters.allStatuses, text.filters.statusLabel],
  );
  const filteredJobs = useMemo(() => {
    const needle = normalizeWorkspaceSearch(deferredHistoryQuery);
    return jobs.filter(
      (job) =>
        (historySource === "all" || job.source === historySource) &&
        (historyStatus === "all" || job.status === historyStatus) &&
        (needle.length === 0 ||
          normalizeWorkspaceSearch(
            `${job.fullName} ${job.sintaUrl ?? ""} ${job.scholarUrl ?? ""} ${job.statusLabel}`,
          ).includes(needle)),
    );
  }, [deferredHistoryQuery, historySource, historyStatus, jobs]);
  const isHistoryFiltered =
    historySource !== "all" ||
    historyStatus !== "all" ||
    historyQuery.trim().length > 0;
  const pageSize = Number(pageSizeValue);
  const totalPages = Math.max(1, Math.ceil(filteredJobs.length / pageSize));
  const safePage = Math.min(Math.max(currentPage, 1), totalPages);
  const visibleJobs = filteredJobs.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );
  const completedCount = jobs.filter(
    (job) => job.status === "succeeded",
  ).length;
  const activeCount = jobs.filter((job) =>
    ["queued", "running", "retrying"].includes(job.status),
  ).length;
  // The server does not state the candidate count per job yet, so the third card counts finished
  // jobs, not candidates.
  const metrics = [
    {
      icon: <CollectionIcon name="search" />,
      id: "jobs",
      label: text.metrics.jobsLabel,
      tone: "completed" as const,
      unit: text.metrics.unit,
      value: isLoadingJobs ? null : (jobsTotal ?? jobs.length),
    },
    {
      icon: <CollectionIcon name="clock" />,
      id: "active",
      label: text.metrics.activeLabel,
      tone: "waiting" as const,
      unit: text.metrics.unit,
      value: isLoadingJobs ? null : activeCount,
    },
    {
      icon: <CollectionIcon name="check" />,
      id: "completed",
      label: text.metrics.completedLabel,
      tone: "completed" as const,
      unit: text.metrics.unit,
      value: isLoadingJobs ? null : completedCount,
    },
  ];

  function applyJobUpdate(id: string, record: JobRecord, extra?: string) {
    setJobs((current) =>
      current.map((job) =>
        job.id === id
          ? {
              ...job,
              status: record.status,
              statusLabel:
                extra !== undefined
                  ? `${getAutomationStatusLabel(locale, record.status)} · ${extra}`
                  : getAutomationStatusLabel(locale, record.status),
              ...jobProgressFields(record),
            }
          : job,
      ),
    );
  }

  function setJobBusy(publicId: string, busy: boolean) {
    setBusyJobIds((current) => {
      const next = new Set(current);
      if (busy) next.add(publicId);
      else next.delete(publicId);
      return next;
    });
  }

  async function sendToReview(publicId: string, announce: boolean) {
    setJobBusy(publicId, true);
    try {
      const result = await syncReviewCasesFromJob(publicId);
      if (!isMounted.current) return;
      setReviewSyncs((current) => ({
        ...current,
        [publicId]: {
          createdCount: result.createdCount,
          firstReviewCaseId: result.reviewCases[0]?.publicId,
        },
      }));
      if (announce) {
        setFeedback({
          message:
            result.createdCount > 0
              ? fill(text.table.sentNewCandidates, {
                  count: result.createdCount.toLocaleString(intlLocale),
                })
              : text.table.allAlreadyInReview,
          tone: "success",
        });
      }
    } catch (error) {
      if (announce && isMounted.current) {
        setFeedback({
          message: apiErrorMessage(error, text.table.sendToReviewError, locale),
          tone: "danger",
        });
      }
    } finally {
      if (isMounted.current) setJobBusy(publicId, false);
    }
  }

  async function pollJob(publicId: string) {
    if (polledJobIds.current.has(publicId)) return;
    polledJobIds.current.add(publicId);
    const wait = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));
    let consecutiveFailures = 0;
    try {
      while (isMounted.current) {
        let record: JobRecord;
        try {
          record = await getJob(publicId);
          consecutiveFailures = 0;
        } catch (error: unknown) {
          if (
            error instanceof ApiRequestError &&
            (error.status === 401 ||
              error.status === 403 ||
              error.status === 404)
          ) {
            return;
          }
          consecutiveFailures += 1;
          if (consecutiveFailures >= 5) {
            return;
          }
          await wait(COLLECTION_POLL_RETRY_MS * consecutiveFailures);
          continue;
        }
        if (!isMounted.current) return;
        applyJobUpdate(publicId, record);
        if (inProgressStatuses.has(record.status)) {
          await wait(pollDelayMs(record.status));
          continue;
        }
        if (record.status === "succeeded" && capabilities.canSendToReview) {
          await sendToReview(publicId, false);
        }
        return;
      }
    } finally {
      polledJobIds.current.delete(publicId);
    }
  }

  async function retry(job: CollectionJob) {
    setJobBusy(job.id, true);
    try {
      const record = await retryJob(job.id);
      if (!isMounted.current) return;
      applyJobUpdate(job.id, record);
      setFeedback({ message: text.form.queuedNotice, tone: "success" });
      void pollJob(job.id);
    } catch (error) {
      if (!isMounted.current) return;
      setFeedback({
        message: apiErrorMessage(error, text.form.retryError, locale),
        tone: "danger",
      });
    } finally {
      if (isMounted.current) setJobBusy(job.id, false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    const cleanName = name.trim();
    const cleanSintaUrl = sintaUrl.trim();
    const cleanScholarUrl = scholarUrl.trim();
    if (
      !isValidScraperPersonName(cleanName) ||
      !collectionProfileMatchesSource(cleanSintaUrl, "sinta") ||
      !collectionProfileMatchesSource(cleanScholarUrl, "scholar")
    ) {
      setFeedback({ message: text.form.validationError, tone: "danger" });
      return;
    }

    setIsSubmitting(true);
    createJob({
      memberPublicId: activeMemberBinding?.memberId,
      name: cleanName,
      scholarUrl: cleanScholarUrl,
      sintaUrl: cleanSintaUrl,
    })
      .then((created) => {
        if (!isMounted.current) return;
        const now = new Date();
        const queued: CollectionJob = {
          candidates: [],
          fullName: cleanName,
          id: created.publicId,
          memberBinding: activeMemberBinding,
          profileUrl: cleanSintaUrl,
          scholarUrl: cleanScholarUrl,
          sintaUrl: cleanSintaUrl,
          source: "sinta",
          sourceLabel: text.sources.sinta,
          status: created.status,
          statusLabel: getAutomationStatusLabel(locale, created.status),
          submittedAt: now.toISOString(),
          submittedAtLabel: formatTimestamp(now.toISOString()),
        };
        setJobs((current) => [queued, ...current]);
        setJobsTotal((total) => (total === null ? total : total + 1));
        setFeedback({ message: text.form.queuedNotice, tone: "success" });
        setName("");
        setSintaUrl("");
        setScholarUrl("");
        setCurrentPage(1);
        void pollJob(created.publicId);
      })
      .catch((error: unknown) => {
        if (!isMounted.current) return;
        setFeedback({
          message: apiErrorMessage(error, text.form.submitError, locale),
          tone: "danger",
        });
      })
      .finally(() => {
        if (isMounted.current) setIsSubmitting(false);
      });
  }

  const rows = visibleJobs.map((job) => {
    const hasPartialIssue =
      job.status === "succeeded" && Boolean(job.failureReason);
    const tone = statusTone(job.status, hasPartialIssue);
    const badgeLabel = hasPartialIssue
      ? text.table.partialStatusLabel
      : job.statusLabel;
    const isLocal = job.id.startsWith("local-");
    const isBusy = busyJobIds.has(job.id);
    const reviewSync = reviewSyncs[job.id];
    const inProgress = inProgressStatuses.has(job.status);
    const failed =
      job.status === "failed" || job.status === "failed_permanently";
    const resultSignal =
      job.status === "succeeded" && reviewSync
        ? {
            primary: reviewSync.createdCount,
            secondary: text.table.newCandidatesSecondary,
            tone:
              reviewSync.createdCount > 0
                ? ("success" as const)
                : ("neutral" as const),
          }
        : job.status === "succeeded"
          ? {
              primary: text.table.donePrimary,
              secondary: text.table.doneSecondary,
              tone: "neutral" as const,
            }
          : inProgress
            ? {
                primary:
                  job.status === "running" && job.progress !== undefined
                    ? `${job.progress}%`
                    : "—",
                secondary:
                  (job.status === "running" && job.progressNote) ||
                  text.table.waitingSecondary,
                tone: "neutral" as const,
              }
            : {
                primary: "—",
                secondary: text.table.noResultsLabel,
                tone: "neutral" as const,
              };
    const action =
      job.status === "succeeded" &&
      reviewSync &&
      reviewSync.createdCount > 0 &&
      reviewSync.firstReviewCaseId &&
      reviewHref ? (
        <NexusWorkspaceLinkButton
          href={`${reviewHref}?record=${encodeURIComponent(reviewSync.firstReviewCaseId)}`}
          key={`${job.id}-action`}
        >
          {fill(text.table.reviewCandidatesButton, {
            count: reviewSync.createdCount.toLocaleString(intlLocale),
          })}
        </NexusWorkspaceLinkButton>
      ) : job.status === "succeeded" &&
        !reviewSync &&
        !isLocal &&
        capabilities.canSendToReview ? (
        <NexusWorkspaceButton
          disabled={isBusy}
          key={`${job.id}-action`}
          onClick={() => void sendToReview(job.id, true)}
          type="button"
        >
          {isBusy ? text.table.sendingButton : text.table.sendToReviewButton}
        </NexusWorkspaceButton>
      ) : job.status === "succeeded" && reviewHref ? (
        <NexusWorkspaceLinkButton href={reviewHref} key={`${job.id}-action`}>
          {text.table.openReviewButton}
        </NexusWorkspaceLinkButton>
      ) : failed && !isLocal && capabilities.canCreateJob ? (
        <NexusWorkspaceButton
          disabled={isBusy}
          key={`${job.id}-action`}
          onClick={() => void retry(job)}
          type="button"
        >
          {isBusy ? text.table.submittingButton : text.table.retryButton}
        </NexusWorkspaceButton>
      ) : (
        <span className={styles.noAction} key={`${job.id}-action`}>
          —
        </span>
      );
    return {
      id: job.id,
      cells: {
        primary: (
          <NexusWorkspaceTablePrimary
            onClick={isLocal ? undefined : () => setAttemptsJobId(job.id)}
            title={job.fullName}
          />
        ),
        sinta: (
          <ProfileLinkCell source="sinta" text={text} url={job.sintaUrl} />
        ),
        scholar: (
          <ProfileLinkCell source="scholar" text={text} url={job.scholarUrl} />
        ),
        status: (
          <span className={styles.statusDetail}>
            <NexusWorkspaceTableBadge tone={tone}>
              {badgeLabel}
            </NexusWorkspaceTableBadge>
            {job.failureReason ? (
              <NexusWorkspaceInfoHint
                label={text.table.issueLabel}
                text={job.failureReason}
              />
            ) : null}
          </span>
        ),
        result: (
          <NexusWorkspaceTableSignal
            primary={resultSignal.primary}
            secondary={resultSignal.secondary}
            tone={resultSignal.tone}
          />
        ),
        submitted: (
          <time dateTime={job.submittedAt}>{job.submittedAtLabel}</time>
        ),
        action,
      },
      mobile: (
        <NexusWorkspaceMobileCard
          action={action}
          eyebrow={
            <NexusWorkspaceTableBadge tone={tone}>
              {badgeLabel}
            </NexusWorkspaceTableBadge>
          }
          meta={
            <dl>
              <div>
                <dt>{text.table.columns.sinta}</dt>
                <dd>
                  <ProfileLinkCell
                    source="sinta"
                    text={text}
                    url={job.sintaUrl}
                  />
                </dd>
              </div>
              <div>
                <dt>{text.table.columns.scholar}</dt>
                <dd>
                  <ProfileLinkCell
                    source="scholar"
                    text={text}
                    url={job.scholarUrl}
                  />
                </dd>
              </div>
              <div>
                <dt>{text.table.columns.result}</dt>
                <dd>
                  {resultSignal.primary} · {resultSignal.secondary}
                </dd>
              </div>
              <div>
                <dt>{text.table.columns.submitted}</dt>
                <dd>{job.submittedAtLabel}</dd>
              </div>
              {job.failureReason ? (
                <div>
                  <dt>{text.table.issueLabel}</dt>
                  <dd>{job.failureReason}</dd>
                </div>
              ) : null}
            </dl>
          }
          title={job.fullName}
        />
      ),
    };
  });

  return (
    <NexusWorkspacePage
      description={text.description}
      descriptionId="collection-description"
      title={text.title}
      titleId="collection-title"
    >
      <NexusWorkspaceMetrics
        locale={locale}
        metrics={metrics}
        unavailable={loadJobsError !== null}
      />
      <div className={styles.workspace}>
        <NexusWorkspaceCard title={text.form.cardTitle}>
          {activeMemberBinding ? (
            <div className={styles.feedback}>
              <NexusMemberContext
                label={text.form.memberContextLabel}
                memberName={activeMemberBinding.memberName}
                sourceLabel={text.sources.sinta}
              />
            </div>
          ) : null}
          {capabilities.canCreateJob ? (
            <form className={styles.form} noValidate onSubmit={submit}>
              <NexusWorkspaceField
                autoComplete="off"
                id="collection-name"
                label={text.form.nameLabel}
                onChange={(event) => setName(event.target.value)}
                placeholder={text.form.namePlaceholder}
                required
                value={name}
              />
              <NexusWorkspaceField
                autoComplete="url"
                id="collection-sinta-url"
                inputMode="url"
                label={text.form.sintaUrlLabel}
                onChange={(event) => setSintaUrl(event.target.value)}
                placeholder={text.form.sintaUrlPlaceholder}
                required
                spellCheck={false}
                type="url"
                value={sintaUrl}
              />
              <NexusWorkspaceField
                autoComplete="url"
                id="collection-scholar-url"
                inputMode="url"
                label={text.form.scholarUrlLabel}
                onChange={(event) => setScholarUrl(event.target.value)}
                placeholder={text.form.scholarUrlPlaceholder}
                required
                spellCheck={false}
                type="url"
                value={scholarUrl}
              />
              <NexusWorkspaceButton
                disabled={isSubmitting}
                tone="primary"
                type="submit"
              >
                {text.form.submitLabel}
              </NexusWorkspaceButton>
            </form>
          ) : (
            <NexusWorkspaceNotice>
              {text.form.noCreateAccess}
            </NexusWorkspaceNotice>
          )}
          {feedback ? (
            <div className={styles.feedback}>
              <NexusWorkspaceNotice tone={feedback.tone}>
                {feedback.message}
              </NexusWorkspaceNotice>
            </div>
          ) : null}
        </NexusWorkspaceCard>

        <div className={styles.historyToolbar}>
          <NexusWorkspaceSearch
            label={text.filters.searchLabel}
            name="collection-history-search"
            onValueChange={(value) => {
              setHistoryQuery(value);
              setCurrentPage(1);
            }}
            placeholder={text.filters.searchPlaceholder}
            value={historyQuery}
          />
          <NexusWorkspaceSelect
            config={historySourceConfig}
            isOpen={isHistorySourceOpen}
            name="collection-history-source"
            onOpenChange={setIsHistorySourceOpen}
            onValueChange={(value) => {
              setHistorySource(value);
              setCurrentPage(1);
            }}
            value={historySource}
          />
          <NexusWorkspaceSelect
            config={historyStatusConfig}
            isOpen={isHistoryStatusOpen}
            name="collection-history-status"
            onOpenChange={setIsHistoryStatusOpen}
            onValueChange={(value) => {
              setHistoryStatus(value);
              setCurrentPage(1);
            }}
            value={historyStatus}
          />
        </div>
        {loadJobsError === null ? (
          <div aria-live="polite" className={styles.historyResultMeta}>
            {historyQuery !== deferredHistoryQuery
              ? text.filters.updatingResults
              : fill(text.filters.jobsFound, {
                  count: filteredJobs.length.toLocaleString(intlLocale),
                })}
          </div>
        ) : null}

        <NexusWorkspaceTableSection
          guidance={text.table.sectionGuidance}
          summary={
            loadJobsError === null
              ? fill(text.filters.historySummary, {
                  filtered: filteredJobs.length.toLocaleString(intlLocale),
                  total: jobs.length.toLocaleString(intlLocale),
                  completed: completedCount.toLocaleString(intlLocale),
                })
              : undefined
          }
          title={text.table.sectionTitle}
          titleId="collection-history-title"
        >
          <NexusWorkspaceRecordTable
            locale={locale}
            caption={text.table.caption}
            columns={columns}
            empty={
              isHistoryFiltered ? (
                <NexusWorkspaceEmptyState
                  locale={locale}
                  description={text.table.filteredEmptyDescription}
                  onResetFilters={resetHistoryFilters}
                  title={text.table.filteredEmptyTitle}
                />
              ) : (
                <NexusWorkspaceEmptyState
                  locale={locale}
                  description={text.table.emptyDescription}
                  title={text.table.emptyTitle}
                />
              )
            }
            error={
              loadJobsError === null ? undefined : (
                <NexusWorkspaceLoadError
                  locale={locale}
                  description={loadJobsError}
                  onRetry={retryLoadJobs}
                  retryLabel={text.table.retryLoadButton}
                  title={text.table.loadErrorTitle}
                />
              )
            }
            isLoading={isLoadingJobs}
            pagination={
              <NexusTablePagination
                currentPage={safePage}
                itemCount={filteredJobs.length}
                navigationLabel={text.pagination.navigationLabel}
                nextPageLabel={text.pagination.nextPageLabel}
                onPageChange={setCurrentPage}
                onPageSizeChange={(value) => {
                  setPageSizeValue(value);
                  setCurrentPage(1);
                }}
                pageLabel={text.pagination.pageLabel}
                pageSizeConfig={pageSizeConfig}
                pageSizeValue={pageSizeValue}
                previousPageLabel={text.pagination.previousPageLabel}
                rangePrefix={text.pagination.rangePrefix}
                totalUnit={text.pagination.totalUnit}
              />
            }
            rows={rows}
          />
        </NexusWorkspaceTableSection>
      </div>

      {attemptsJobId !== null ? (
        <NexusWorkspaceDrawer
          closeLabel={text.attempts.closeLabel}
          description={text.attempts.description}
          eyebrow={text.attempts.eyebrow}
          onClose={() => setAttemptsJobId(null)}
          title={jobs.find((job) => job.id === attemptsJobId)?.fullName ?? ""}
        >
          {attemptsError !== null ? (
            <NexusWorkspaceNotice tone="danger">
              {attemptsError}
            </NexusWorkspaceNotice>
          ) : isLoadingAttempts ? (
            <p>{text.attempts.loading}</p>
          ) : attempts.length === 0 ? (
            <p>{text.attempts.empty}</p>
          ) : (
            <ul className={styles.attemptList}>
              {attempts.map((attempt) => (
                <li className={styles.attemptItem} key={attempt.publicId}>
                  <div className={styles.attemptHeader}>
                    <strong>
                      {attemptSourceLabels[attempt.source] ?? attempt.source}
                    </strong>
                    <NexusWorkspaceTableBadge
                      tone={
                        attempt.status === "succeeded"
                          ? "success"
                          : attempt.status === "failed"
                            ? "danger"
                            : "waiting"
                      }
                    >
                      {attempt.status === "succeeded"
                        ? text.attempts.statusSucceeded
                        : attempt.status === "failed"
                          ? text.attempts.statusFailed
                          : attempt.status}
                    </NexusWorkspaceTableBadge>
                  </div>
                  <time dateTime={attempt.createdAt}>
                    {formatTimestamp(attempt.createdAt)}
                  </time>
                  {attempt.errorMessage ? (
                    <details>
                      <summary>{text.attempts.technicalDetails}</summary>
                      <p>{attempt.errorMessage}</p>
                    </details>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </NexusWorkspaceDrawer>
      ) : null}
    </NexusWorkspacePage>
  );
}
