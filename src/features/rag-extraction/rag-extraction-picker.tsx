"use client";

import { RAG_EXTRACTION_POLL_MS } from "@configs/limits";
import { useEffect, useMemo, useState } from "react";
import {
  NexusWorkspaceButton,
  NexusWorkspaceCard,
  NexusWorkspaceLinkButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import {
  type NexusSelectConfig,
  NexusWorkspaceSelect,
} from "@/components/workspace/workspace-select";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { workspaceHref } from "@/i18n/nexus-routes";
import { apiErrorMessage } from "@/lib/api-client";
import { getJob, type JobStatus } from "@/lib/api-jobs";
import {
  type ExtractionJob,
  type ExtractionProfile,
  getExtractionResult,
  listExtractionProfiles,
  startExtraction,
} from "@/lib/api-rag";
import { getAutomationStatusLabel } from "@/shared/automation-status/automation-status-content";
import { NexusDocumentNav } from "@/shared/document-workspace/document-nav";
import { useNexusDocumentCatalog } from "@/shared/document-workspace/document-server";
import { getExtractionPageCopy } from "./rag-extraction-content";
import styles from "./rag-extraction-picker.module.css";

const TERMINAL: readonly JobStatus[] = [
  "succeeded",
  "failed",
  "failed_permanently",
];

const ACTIVE_EXTRACTION_STORAGE_KEY = "nexus-active-extraction-job";

type StoredExtractionJob = {
  documentId: string;
  id: string;
  profileId: string;
};

type NexusRagExtractionPickerProps = {
  canCreateJob?: boolean;
  description: string;
  initialDocumentId?: string;
  locale: Locale;
  title: string;
};

export function NexusRagExtractionPicker({
  canCreateJob = true,
  description,
  initialDocumentId,
  locale,
  title,
}: NexusRagExtractionPickerProps) {
  const copy = getExtractionPageCopy(locale);
  const libraryHref = workspaceHref(locale, "documents");
  const reviewHref = workspaceHref(locale, "reviews");
  const catalog = useNexusDocumentCatalog(locale);
  const [profiles, setProfiles] = useState<ExtractionProfile[]>([]);
  const [profilesError, setProfilesError] = useState("");
  const [chosenDocument, setChosenDocument] = useState(initialDocumentId ?? "");
  const [chosenProfile, setChosenProfile] = useState("");
  const [isDocumentOpen, setIsDocumentOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState("");
  const [job, setJob] = useState<{
    id: string;
    status: JobStatus;
  } | null>(null);
  const [candidateCount, setCandidateCount] = useState<number | null>(null);

  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(ACTIVE_EXTRACTION_STORAGE_KEY);
    } catch {
      return;
    }
    if (!raw) return;
    let saved: StoredExtractionJob | null = null;
    try {
      saved = JSON.parse(raw) as StoredExtractionJob;
    } catch {
      sessionStorage.removeItem(ACTIVE_EXTRACTION_STORAGE_KEY);
      return;
    }
    if (!saved?.id) return;
    // The page was opened for another document, so the result of this job does not belong on it.
    if (initialDocumentId && saved.documentId !== initialDocumentId) return;
    if (saved.documentId) {
      setChosenDocument((current) => current || saved.documentId);
    }
    if (saved.profileId) {
      setChosenProfile((current) => current || saved.profileId);
    }
    let cancelled = false;
    getJob(saved.id)
      .then((record) => {
        if (!cancelled) setJob({ id: record.publicId, status: record.status });
      })
      .catch(() => {
        sessionStorage.removeItem(ACTIVE_EXTRACTION_STORAGE_KEY);
      });
    return () => {
      cancelled = true;
    };
  }, [initialDocumentId]);

  useEffect(() => {
    let cancelled = false;
    listExtractionProfiles()
      .then((items) => {
        if (!cancelled) setProfiles(items);
      })
      .catch((cause: unknown) => {
        if (cancelled) return;
        setProfilesError(
          apiErrorMessage(cause, copy.profilesLoadError, locale),
        );
      });
    return () => {
      cancelled = true;
    };
  }, [copy.profilesLoadError, locale]);

  useEffect(() => {
    if (!job || TERMINAL.includes(job.status)) return;
    const timer = window.setInterval(() => {
      getJob(job.id)
        .then((record) =>
          setJob((current) =>
            current?.id === job.id
              ? { id: job.id, status: record.status }
              : current,
          ),
        )
        .catch(() => undefined);
    }, RAG_EXTRACTION_POLL_MS);
    return () => window.clearInterval(timer);
  }, [job]);

  const succeededJobId = job?.status === "succeeded" ? job.id : null;
  useEffect(() => {
    if (!succeededJobId) return;
    let cancelled = false;
    getExtractionResult(succeededJobId)
      .then((result) => {
        if (cancelled) return;
        // A result with no fields and no rows still carries one empty review case.
        const hasData = result.fields.length > 0 || result.records.length > 0;
        setCandidateCount(hasData ? result.reviewCasePublicIds.length : 0);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [succeededJobId]);

  const documents = useMemo(
    () =>
      catalog.documents
        // The server refuses a document whose index is not ready.
        .filter((document) => document.capabilities.includes("extraction"))
        .map((document) => ({
          id: document.id,
          label: document.title,
          meta: `${document.fileLabel} · ${document.statusLabel}`,
        })),
    [catalog.documents],
  );
  const documentId = documents.some((item) => item.id === chosenDocument)
    ? chosenDocument
    : (documents[0]?.id ?? "");
  const profileId = profiles.some((item) => item.id === chosenProfile)
    ? chosenProfile
    : (profiles[0]?.id ?? "");

  const documentConfig = useMemo<NexusSelectConfig | null>(() => {
    const [first, ...rest] = documents;
    if (!first) return null;
    return {
      defaultValue: first.id,
      id: "extraction-document",
      label: copy.documentSelectLabel,
      options: [
        { label: `${first.label} · ${first.meta}`, value: first.id },
        ...rest.map((document) => ({
          label: `${document.label} · ${document.meta}`,
          value: document.id,
        })),
      ],
    };
  }, [copy.documentSelectLabel, documents]);
  const profileConfig = useMemo<NexusSelectConfig | null>(() => {
    const [first, ...rest] = profiles;
    if (!first) return null;
    return {
      defaultValue: first.id,
      id: "extraction-profile",
      label: copy.profileSelectLabel,
      options: [
        { label: first.name[locale], value: first.id },
        ...rest.map((profile) => ({
          label: profile.name[locale],
          value: profile.id,
        })),
      ],
    };
  }, [copy.profileSelectLabel, locale, profiles]);

  /** The status below the form belongs to the document and profile it was started with. */
  function clearResult() {
    setJob(null);
    setCandidateCount(null);
    setError("");
  }

  async function start() {
    if (isStarting) return;
    if (!documentId || !profileId) {
      setError(copy.missingSelectionError);
      return;
    }
    setError("");
    setCandidateCount(null);
    setIsStarting(true);
    try {
      const created: ExtractionJob = await startExtraction({
        documentPublicId: documentId,
        profile: profileId,
      });
      const status: JobStatus =
        created.status === "queued" ? "queued" : "running";
      setJob({
        id: created.jobPublicId,
        status,
      });
      try {
        sessionStorage.setItem(
          ACTIVE_EXTRACTION_STORAGE_KEY,
          JSON.stringify({
            documentId,
            id: created.jobPublicId,
            profileId,
          } satisfies StoredExtractionJob),
        );
      } catch {
        // Ignore storage quota issues.
      }
    } catch (cause) {
      sessionStorage.removeItem(ACTIVE_EXTRACTION_STORAGE_KEY);
      setJob(null);
      setError(apiErrorMessage(cause, copy.startError, locale));
    } finally {
      setIsStarting(false);
    }
  }

  return (
    <NexusWorkspacePage
      description={description}
      descriptionId="extraction-description"
      title={title}
      titleId="extraction-title"
    >
      <NexusDocumentNav locale={locale} />
      <div className={styles.empty}>
        <div className={styles.panel}>
          <NexusWorkspaceCard title={copy.cardTitle}>
            <div className={styles.picker}>
              {documentConfig ? (
                <NexusWorkspaceSelect
                  config={documentConfig}
                  isOpen={isDocumentOpen}
                  name="extraction-document"
                  onOpenChange={setIsDocumentOpen}
                  onValueChange={(id) => {
                    setChosenDocument(id);
                    clearResult();
                  }}
                  value={documentId}
                />
              ) : (
                <NexusWorkspaceLinkButton href={libraryHref}>
                  {copy.openLibraryLabel}
                </NexusWorkspaceLinkButton>
              )}
              {profileConfig ? (
                <NexusWorkspaceSelect
                  config={profileConfig}
                  isOpen={isProfileOpen}
                  name="extraction-profile"
                  onOpenChange={setIsProfileOpen}
                  onValueChange={(id) => {
                    setChosenProfile(id);
                    clearResult();
                  }}
                  value={profileId}
                />
              ) : null}
              <p className={styles.hint}>
                {
                  profiles.find((item) => item.id === profileId)?.description[
                    locale
                  ]
                }
              </p>
              <NexusWorkspaceButton
                disabled={!canCreateJob || isStarting}
                onClick={start}
                tone="primary"
                type="button"
              >
                {copy.startLabel}
              </NexusWorkspaceButton>
            </div>
          </NexusWorkspaceCard>
          {profilesError ? (
            <NexusWorkspaceNotice tone="danger">
              {profilesError}
            </NexusWorkspaceNotice>
          ) : null}
          {error ? (
            <NexusWorkspaceNotice tone="danger">{error}</NexusWorkspaceNotice>
          ) : null}
          {job ? (
            <NexusWorkspaceNotice
              tone={
                job.status === "succeeded"
                  ? "success"
                  : job.status === "failed" ||
                      job.status === "failed_permanently"
                    ? "danger"
                    : undefined
              }
            >
              {fill(copy.statusMessage, {
                status: getAutomationStatusLabel(locale, job.status),
              })}
              {job.status !== "succeeded" || candidateCount === null
                ? ""
                : candidateCount === 0
                  ? ` ${copy.noMatchesNote}`
                  : ` ${fill(copy.candidatesSentNote, { count: candidateCount })}`}
            </NexusWorkspaceNotice>
          ) : null}
          {job?.status === "succeeded" && candidateCount !== 0 ? (
            <NexusWorkspaceLinkButton href={reviewHref}>
              {copy.openReviewLabel}
            </NexusWorkspaceLinkButton>
          ) : null}
        </div>
      </div>
    </NexusWorkspacePage>
  );
}
