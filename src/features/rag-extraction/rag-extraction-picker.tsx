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
import { getAutomationStatusLabel } from "@/features/automation-status/automation-status-content";
import { NexusDocumentNav } from "@/features/document-workspace/document-nav";
import { useNexusDocumentCatalog } from "@/features/document-workspace/document-server";
import { getExtractionPageCopy } from "@/features/rag-extraction/rag-extraction-content";
import styles from "@/features/rag-extraction/rag-extraction-picker.module.css";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import { apiErrorMessage } from "@/lib/api-client";
import { getJob, type JobStatus } from "@/lib/api-jobs";
import {
  type ExtractionJob,
  type ExtractionProfile,
  getExtractionResult,
  listExtractionProfiles,
  startExtraction,
} from "@/lib/api-rag";
import { workspaceHref } from "@/lib/nexus-routes";

const TERMINAL: readonly JobStatus[] = [
  "succeeded",
  "failed",
  "failed_permanently",
];

type NexusRagExtractionPickerProps = {
  canCreateJob?: boolean;
  description: string;
  locale: Locale;
  title: string;
};

export function NexusRagExtractionPicker({
  canCreateJob = true,
  description,
  locale,
  title,
}: NexusRagExtractionPickerProps) {
  const copy = getExtractionPageCopy(locale);
  const libraryHref = workspaceHref(locale, "documents");
  const reviewHref = workspaceHref(locale, "reviews");
  const catalog = useNexusDocumentCatalog(locale);
  const [profiles, setProfiles] = useState<ExtractionProfile[]>([]);
  const [profilesError, setProfilesError] = useState("");
  const [chosenDocument, setChosenDocument] = useState("");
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
      catalog.documents.map((document) => ({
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
        { label: `${first.id} · ${first.name[locale]}`, value: first.id },
        ...rest.map((profile) => ({
          label: `${profile.id} · ${profile.name[locale]}`,
          value: profile.id,
        })),
      ],
    };
  }, [copy.profileSelectLabel, locale, profiles]);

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
      setJob({
        id: created.jobPublicId,
        status: created.status === "queued" ? "queued" : "running",
      });
    } catch (cause) {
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
          <NexusWorkspaceCard
            description={copy.cardDescription}
            title={copy.cardTitle}
          >
            <div className={styles.picker}>
              {documentConfig ? (
                <NexusWorkspaceSelect
                  config={documentConfig}
                  isOpen={isDocumentOpen}
                  name="extraction-document"
                  onOpenChange={setIsDocumentOpen}
                  onValueChange={setChosenDocument}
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
                  onValueChange={setChosenProfile}
                  value={profileId}
                />
              ) : null}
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
                status: getAutomationStatusLabel(
                  locale,
                  job.status,
                ).toLocaleLowerCase(),
              })}
              {job.status !== "succeeded" || candidateCount === null
                ? ""
                : candidateCount === 0
                  ? ` ${copy.noMatchesNote}`
                  : ` ${fill(copy.candidatesSentNote, { count: candidateCount })}`}
            </NexusWorkspaceNotice>
          ) : null}
          {job?.status === "succeeded" && candidateCount ? (
            <NexusWorkspaceLinkButton href={reviewHref}>
              {copy.openReviewLabel}
            </NexusWorkspaceLinkButton>
          ) : null}
        </div>
      </div>
    </NexusWorkspacePage>
  );
}
