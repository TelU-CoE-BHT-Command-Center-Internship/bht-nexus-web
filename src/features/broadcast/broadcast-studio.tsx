"use client";

import {
  ANNOUNCEMENT_VISIBLE_MS,
  BROADCAST_DELIVERY_PAGE_SIZE,
} from "@configs/limits";
import { NEXUS_BRAND } from "@configs/navigation";
import type { JSONContent } from "@tiptap/react";
import dynamic from "next/dynamic";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import {
  NexusWorkspaceButton,
  NexusWorkspaceField,
  NexusWorkspaceLoadError,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { useNexusWorkspaceUnsavedChanges } from "@/components/workspace/workspace-unsaved-changes";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import {
  type BroadcastDetail,
  type BroadcastRecipients,
  createBroadcast,
  getBroadcast,
  retryBroadcast,
  type SavedBroadcast,
  sendBroadcast,
  testBroadcast,
  updateBroadcast,
  uploadBroadcastImage,
} from "@/lib/api-broadcasts";
import { ApiRequestError, apiErrorMessage } from "@/lib/api-client";
import { nexusValidEmail } from "@/shared/members/members-model";
import styles from "./broadcast.module.css";
import {
  broadcastDocumentIsEmpty,
  broadcastEditorContent,
  broadcastWordCount,
  normalizeBroadcastDocument,
  summarizeBroadcastDocument,
} from "./broadcast-content";
import { NexusBroadcastDialog } from "./broadcast-dialog";
import type { BroadcastEditorHandle } from "./broadcast-editor";

const NexusBroadcastEditor = dynamic(
  () =>
    import("./broadcast-editor").then((module) => module.NexusBroadcastEditor),
  { ssr: false },
);

import { NexusBroadcastEmailPreview } from "./broadcast-email";
import { NexusBroadcastIcon } from "./broadcast-icons";
import {
  BROADCAST_SUBJECT_MAX_LENGTH,
  type BroadcastCheckId,
  type BroadcastDraft,
  type BroadcastLocalImage,
  broadcastContentOverview,
  broadcastDraftIsDirty,
  createEmptyBroadcastDraft,
  evaluateBroadcastReadiness,
  revokeBroadcastImages,
} from "./broadcast-model";
import {
  NexusBroadcastChecklistPanel,
  NexusBroadcastRecipientsPanel,
} from "./broadcast-panels";
import { type BroadcastText, broadcastText } from "./broadcast-text";

type DraftAction =
  | { type: "content"; value: JSONContent }
  | { image: BroadcastLocalImage; type: "image" }
  | { type: "reset" }
  | { type: "load"; value: BroadcastDraft }
  | { type: "images"; value: BroadcastDraft["images"] }
  | { type: "subject"; value: string };

function draftReducer(
  draft: BroadcastDraft,
  action: DraftAction,
): BroadcastDraft {
  switch (action.type) {
    case "load":
      return action.value;
    case "images":
      return { ...draft, images: action.value };
    case "content":
      return { ...draft, content: action.value };
    case "image":
      return {
        ...draft,
        images: { ...draft.images, [action.image.id]: action.image },
      };
    case "reset":
      return createEmptyBroadcastDraft();
    case "subject":
      return { ...draft, subject: action.value };
  }
}

function draftFromSaved(row: SavedBroadcast): BroadcastDraft {
  const images = Array.isArray(row.images) ? row.images : [];
  return {
    subject: row.subject,
    content: broadcastEditorContent(row.document),
    recipientMode: "ACTIVE_MEMBERS_WITH_EMAIL",
    images: Object.fromEntries(
      images.map((image) => [
        image.imageId,
        {
          id: image.imageId,
          name: image.name,
          objectUrl: image.url,
          size: 0,
          width: image.width,
          height: image.height,
        },
      ]),
    ),
  };
}

function fingerprint(draft: BroadcastDraft) {
  return JSON.stringify({
    subject: draft.subject.trim(),
    document: normalizeBroadcastDocument(draft.content),
  });
}

function deliveryLabel(
  delivery: BroadcastDetail["deliveries"][number],
  copy: BroadcastText["studio"]["deliveryLabels"],
) {
  if (delivery.status === "pending") return copy.pending;
  if (delivery.status === "sending") return copy.sending;
  if (delivery.status === "accepted")
    return delivery.deliveryMode === "capture"
      ? copy.acceptedCapture
      : copy.acceptedEmail;
  if (delivery.status === "unknown") return copy.unknown;
  if (delivery.failureCode === "sender_configuration_changed")
    return copy.senderChanged;
  if (
    [
      "rate_limit_exceeded",
      "daily_quota_exceeded",
      "monthly_quota_exceeded",
    ].includes(delivery.failureCode ?? "")
  )
    return copy.rateLimited;
  return copy.rejected;
}

function scrollBehavior(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

function revealHeading(id: string) {
  const heading = document.getElementById(id);
  heading?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  heading?.focus({ preventScroll: true });
}

/**
 * Owner of one broadcast draft. Title, editor document and local images are kept here; the checks,
 * email view, change state and send review are all derived from the same draft.
 */
export function NexusBroadcastStudio({
  recipients,
  initialPublicId,
  isNewDraft,
  canCompose,
  onNewDraft,
  onSaved,
}: {
  recipients: BroadcastRecipients;
  initialPublicId?: string;
  /** This empty draft replaces an opened broadcast, so it takes the focus and says so. */
  isNewDraft: boolean;
  canCompose: boolean;
  onNewDraft: () => void;
  onSaved: () => void;
}) {
  const locale = useLocale();
  const text = broadcastText(locale);
  const copy = text.studio;
  const intl = INTL_LOCALE[locale];
  const technicalId = useId();
  const ids = {
    checklist: `${technicalId}-checklist`,
    composer: `${technicalId}-composer`,
    contentError: `${technicalId}-content-error`,
    contentHint: `${technicalId}-content-hint`,
    contentLabel: `${technicalId}-content-label`,
    delivery: `${technicalId}-delivery`,
    preview: `${technicalId}-preview`,
    recipients: `${technicalId}-recipients`,
    reviewButton: `${technicalId}-review`,
    subject: `${technicalId}-subject`,
    subjectError: `${technicalId}-subject-error`,
    subjectHint: `${technicalId}-subject-hint`,
  };

  const [draft, dispatch] = useReducer(
    draftReducer,
    undefined,
    createEmptyBroadcastDraft,
  );
  const [editorKey, setEditorKey] = useState(0);
  const [showErrors, setShowErrors] = useState(false);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isResetOpen, setIsResetOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [saved, setSaved] = useState<SavedBroadcast | null>(null);
  const [baseline, setBaseline] = useState("");
  const [detail, setDetail] = useState<BroadcastDetail | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(initialPublicId));
  const [hasOpened, setHasOpened] = useState(!initialPublicId);
  const loadSequence = useRef(0);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isTest, setIsTest] = useState(false);
  const [testEmails, setTestEmails] = useState(["", ""]);
  const [reviewedRecipients, setReviewedRecipients] = useState(recipients);
  const [isRetryOpen, setIsRetryOpen] = useState(false);
  const [deliveryLimit, setDeliveryLimit] = useState(
    BROADCAST_DELIVERY_PAGE_SIZE,
  );
  const testRequest = useRef<{ signature: string; id: string } | null>(null);
  const editorRef = useRef<BroadcastEditorHandle>(null);
  const imagesRef = useRef(draft.images);

  const messageDocument = useMemo(
    () => normalizeBroadcastDocument(draft.content),
    [draft.content],
  );
  const previewDocument = useDeferredValue(messageDocument);
  const previewSubject = useDeferredValue(draft.subject);
  const readiness = useMemo(
    () =>
      evaluateBroadcastReadiness({
        document: messageDocument,
        images: draft.images,
        locale,
        recipients,
        subject: draft.subject,
        text,
      }),
    [messageDocument, draft.images, draft.subject, locale, recipients, text],
  );
  const wordCount = useMemo(
    () => broadcastWordCount(messageDocument),
    [messageDocument],
  );
  const imageCount = useMemo(
    () => summarizeBroadcastDocument(messageDocument).images.length,
    [messageDocument],
  );
  const isDirty = saved
    ? fingerprint(draft) !== baseline
    : broadcastDraftIsDirty(draft, messageDocument);
  const isReadOnly =
    !canCompose || (saved !== null && saved.status !== "draft");
  const subjectLength = draft.subject.trim().length;
  const subjectError =
    subjectLength > BROADCAST_SUBJECT_MAX_LENGTH
      ? fill(copy.subjectMaxLengthError, {
          max: BROADCAST_SUBJECT_MAX_LENGTH.toLocaleString(intl),
        })
      : showErrors && subjectLength === 0
        ? copy.subjectRequiredError
        : undefined;
  const contentError =
    showErrors && broadcastDocumentIsEmpty(messageDocument)
      ? copy.contentRequiredError
      : undefined;
  const recipientCount = recipients.addresses.length;
  const recipientsLabel =
    recipientCount > 0
      ? fill(copy.recipientsSummaryWithCount, {
          count: recipientCount.toLocaleString(intl),
        })
      : copy.recipientsSummaryEmpty;

  useNexusWorkspaceUnsavedChanges({
    confirmLabel: copy.leaveConfirmLabel,
    description: copy.leaveConfirmDescription,
    isDirty,
    title: copy.leaveConfirmTitle,
  });

  useEffect(() => {
    const currentUrls = new Set(
      Object.values(draft.images).map((image) => image.objectUrl),
    );
    for (const image of Object.values(imagesRef.current)) {
      if (
        image.objectUrl.startsWith("blob:") &&
        !currentUrls.has(image.objectUrl)
      )
        URL.revokeObjectURL(image.objectUrl);
    }
    imagesRef.current = draft.images;
  }, [draft.images]);
  useEffect(() => () => revokeBroadcastImages(imagesRef.current), []);

  const loadDraft = useCallback(() => {
    if (!initialPublicId) return;
    const sequence = ++loadSequence.current;
    void getBroadcast(initialPublicId)
      .then((row) => {
        if (sequence !== loadSequence.current) return;
        const loaded = draftFromSaved(row);
        dispatch({ type: "load", value: loaded });
        setSaved(row);
        setDetail(row);
        setBaseline(fingerprint(loaded));
        setError("");
        setIsLoading(false);
        setHasOpened(true);
      })
      .catch((caughtError) => {
        if (sequence === loadSequence.current) {
          setError(apiErrorMessage(caughtError, copy.draftLoadError, locale));
          setIsLoading(false);
        }
      });
  }, [copy.draftLoadError, initialPublicId, locale]);
  useEffect(() => {
    loadDraft();
    return () => {
      loadSequence.current++;
    };
  }, [loadDraft]);

  useEffect(() => {
    if (!isNewDraft) return;
    setAnnouncement(copy.newDraftAnnouncement);
    document.getElementById(ids.subject)?.focus();
  }, [copy.newDraftAnnouncement, ids.subject, isNewDraft]);

  useEffect(() => {
    if (!announcement) return;
    const timeoutId = window.setTimeout(
      () => setAnnouncement(""),
      ANNOUNCEMENT_VISIBLE_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [announcement]);

  const handleContentChange = useCallback((value: JSONContent) => {
    dispatch({ type: "content", value });
  }, []);
  const handleImageAdd = useCallback((image: BroadcastLocalImage) => {
    dispatch({ image, type: "image" });
  }, []);

  function resolveCheck(checkId: BroadcastCheckId) {
    switch (checkId) {
      case "subject":
        document.getElementById(ids.subject)?.focus();
        return;
      case "content":
        editorRef.current?.focus();
        return;
      case "links":
        editorRef.current?.reviewLinks();
        return;
      case "images":
        editorRef.current?.reviewImages();
        return;
      case "recipients":
        revealHeading(ids.recipients);
    }
  }

  function requestReview(test = false) {
    const checks = readiness.checks.filter(
      (check) => !test || check.id !== "recipients",
    );
    if (checks.every((check) => check.status === "complete")) {
      setIsTest(test);
      setReviewedRecipients(recipients);
      setError("");
      setIsReviewOpen(true);
      return;
    }
    setShowErrors(true);
    const remaining = checks.filter(
      (check) => check.status !== "complete",
    ).length;
    setAnnouncement(
      fill(copy.notReadyAnnouncement, {
        remaining: remaining.toLocaleString(intl),
      }),
    );
    const firstIncomplete = checks.find((check) => check.status !== "complete");
    if (firstIncomplete) resolveCheck(firstIncomplete.id);
  }

  function resetDraft() {
    if (initialPublicId) {
      onNewDraft();
      return;
    }
    revokeBroadcastImages(draft.images);
    dispatch({ type: "reset" });
    setSaved(null);
    setDetail(null);
    setBaseline("");
    setError("");
    setNotice("");
    testRequest.current = null;
    setEditorKey((key) => key + 1);
    setShowErrors(false);
    setIsResetOpen(false);
    setAnnouncement(copy.newDraftAnnouncement);
    window.requestAnimationFrame(() =>
      document.getElementById(ids.subject)?.focus(),
    );
  }

  function closeReview() {
    setIsReviewOpen(false);
    /* The trigger button can only be focused after the modal dialog is really closed. */
    window.requestAnimationFrame(() =>
      document.getElementById(ids.reviewButton)?.focus(),
    );
  }

  const deliveryUnavailable = !recipients.delivery.configured;

  async function saveDraft(): Promise<SavedBroadcast> {
    if (saved && !isDirty) return saved;
    const incomplete = readiness.checks.find(
      (check) =>
        (check.id === "links" || check.id === "images") &&
        check.status !== "complete",
    );
    if (incomplete) {
      resolveCheck(incomplete.id);
      throw new Error(incomplete.label);
    }
    const images = { ...draft.images };
    const used = summarizeBroadcastDocument(messageDocument).images;
    for (const imageId of new Set(used.map((image) => image.imageId))) {
      const image = images[imageId];
      if (!image) throw new Error(copy.missingImageSaveError);
      if (image.file && image.objectUrl.startsWith("blob:")) {
        const uploaded = await uploadBroadcastImage(image.file);
        images[imageId] = { ...image, objectUrl: uploaded.url };
      }
    }
    dispatch({ type: "images", value: images });
    const body = {
      subject: draft.subject.trim(),
      document: messageDocument,
      images: [...new Set(used.map((image) => image.imageId))].map(
        (imageId) => ({
          imageId,
          url: images[imageId].objectUrl,
          name: images[imageId].name,
          width: images[imageId].width,
          height: images[imageId].height,
        }),
      ),
    };
    const row = saved
      ? await updateBroadcast(saved.publicId, {
          ...body,
          expectedVersion: saved.version,
        })
      : await createBroadcast(body);
    setSaved(row);
    setBaseline(fingerprint(draft));
    setNotice(copy.draftSavedNotice);
    onSaved();
    return row;
  }

  function explainFailure(caughtError: unknown) {
    setError(
      caughtError instanceof ApiRequestError
        ? apiErrorMessage(caughtError, copy.actionFailedFallback, locale)
        : caughtError instanceof Error
          ? caughtError.message
          : copy.actionFailedFallback,
    );
  }

  async function save() {
    if (isBusy || isReadOnly) return;
    setIsBusy(true);
    setError("");
    try {
      await saveDraft();
    } catch (caughtError) {
      explainFailure(caughtError);
    } finally {
      setIsBusy(false);
    }
  }

  async function deliver() {
    if (isBusy || isReadOnly) return;
    const emails = testEmails
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);
    if (
      isTest &&
      (emails.length === 0 || emails.some((email) => !nexusValidEmail(email)))
    ) {
      setError(copy.testEmailRequiredError);
      return;
    }
    setIsBusy(true);
    setError("");
    try {
      const row = await saveDraft();
      if (isTest) {
        const signature = JSON.stringify({
          publicId: row.publicId,
          version: row.version,
          emails,
        });
        if (testRequest.current?.signature !== signature)
          testRequest.current = { signature, id: crypto.randomUUID() };
        await testBroadcast(
          row.publicId,
          row.version,
          testRequest.current.id,
          emails,
        );
        setDetail(await getBroadcast(row.publicId));
        testRequest.current = null;
        setNotice(copy.testQueuedNotice);
      } else {
        const result = await sendBroadcast(
          row.publicId,
          row.version,
          reviewedRecipients.recipientHash,
        );
        setSaved(result);
        setDetail(result);
        setNotice(copy.broadcastQueuedNotice);
      }
      closeReview();
      onSaved();
    } catch (caughtError) {
      explainFailure(caughtError);
    } finally {
      setIsBusy(false);
    }
  }

  async function refreshResults() {
    if (!saved || isBusy) return;
    setIsBusy(true);
    setError("");
    try {
      const row = await getBroadcast(saved.publicId);
      setDetail(row);
      if (row.version !== saved.version) setError(copy.draftChangedError);
      else setSaved(row);
      onSaved();
    } catch (caughtError) {
      explainFailure(caughtError);
    } finally {
      setIsBusy(false);
    }
  }

  async function retry() {
    if (!saved || isBusy) return;
    setIsBusy(true);
    setError("");
    try {
      const row = await retryBroadcast(saved.publicId, saved.version);
      setSaved(row);
      setDetail(row);
      setIsRetryOpen(false);
      onSaved();
    } catch (caughtError) {
      explainFailure(caughtError);
    } finally {
      setIsBusy(false);
    }
  }
  const subjectDescription = [
    ids.subjectHint,
    subjectError ? ids.subjectError : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <>
      {isLoading ? (
        <NexusWorkspaceState
          description={copy.loadingDescription}
          eyebrow={copy.loadingEyebrow}
          title={copy.loadingTitle}
        />
      ) : !hasOpened ? (
        <NexusWorkspaceLoadError
          description={error}
          locale={locale}
          onRetry={() => {
            setIsLoading(true);
            loadDraft();
          }}
          title={copy.loadErrorTitle}
        />
      ) : (
        <>
          {error ? (
            <NexusWorkspaceNotice tone="danger">{error}</NexusWorkspaceNotice>
          ) : notice ? (
            <NexusWorkspaceNotice tone="success">{notice}</NexusWorkspaceNotice>
          ) : null}
          <div className={styles.studio}>
            <section aria-labelledby={ids.composer} className={styles.composer}>
              <header className={styles.composerHeader}>
                <span aria-hidden="true" className={styles.composerIcon}>
                  <NexusBroadcastIcon name="pencil" />
                </span>
                <div className={styles.composerHeading}>
                  <h3 id={ids.composer}>
                    {saved ? copy.savedTitle : copy.createTitle}
                  </h3>
                </div>
                <div className={styles.composerActions}>
                  {!isReadOnly ? (
                    <NexusWorkspaceButton
                      disabled={isBusy || (!isDirty && Boolean(saved))}
                      onClick={() => void save()}
                      type="button"
                    >
                      {isBusy ? copy.processingButton : copy.saveDraftButton}
                    </NexusWorkspaceButton>
                  ) : null}
                  {!isReadOnly ? (
                    <NexusWorkspaceButton
                      disabled={isBusy}
                      onClick={() => requestReview(true)}
                      type="button"
                    >
                      {copy.sendTestButton}
                    </NexusWorkspaceButton>
                  ) : null}
                  <NexusWorkspaceButton
                    onClick={() => revealHeading(ids.preview)}
                    type="button"
                  >
                    <NexusBroadcastIcon name="eye" />
                    {copy.emailPreviewButton}
                  </NexusWorkspaceButton>
                  {!isReadOnly ? (
                    <NexusWorkspaceButton
                      disabled={isBusy}
                      id={ids.reviewButton}
                      onClick={() => requestReview()}
                      tone="primary"
                      type="button"
                    >
                      <NexusBroadcastIcon name="send" />
                      {copy.reviewSendButton}
                    </NexusWorkspaceButton>
                  ) : null}
                </div>
              </header>

              {/* Email envelope row: sender, recipient and title, like writing an email. */}
              <div className={styles.envelope}>
                <div className={styles.envelopeRow}>
                  <span className={styles.envelopeLabel}>{copy.fromLabel}</span>
                  <span className={styles.envelopeValue}>
                    <span aria-hidden="true" className={styles.envelopeAvatar}>
                      {text.email.avatarInitials}
                    </span>
                    <span className={styles.envelopeText}>
                      <strong>{NEXUS_BRAND.name}</strong>
                      <small>{recipients.delivery.sender}</small>
                    </span>
                  </span>
                </div>
                <div className={styles.envelopeRow}>
                  <span className={styles.envelopeLabel}>{copy.toLabel}</span>
                  <span className={styles.envelopeValue}>
                    <span aria-hidden="true" className={styles.envelopeIcon}>
                      <NexusBroadcastIcon name="people" />
                    </span>
                    <span className={styles.envelopeText}>
                      <strong>{copy.toActiveWithEmail}</strong>
                    </span>
                    <span
                      className={styles.envelopeBadge}
                      data-empty={recipientCount === 0 || undefined}
                    >
                      {fill(copy.recipientsCountBadge, {
                        count: recipientCount.toLocaleString(intl),
                      })}
                    </span>
                  </span>
                </div>
                <div
                  className={styles.envelopeRow}
                  data-invalid={subjectError ? "" : undefined}
                >
                  <label className={styles.envelopeLabel} htmlFor={ids.subject}>
                    {copy.subjectLabel}
                    <i aria-hidden="true">*</i>
                  </label>
                  <span className={styles.subjectField}>
                    <input
                      aria-describedby={subjectDescription}
                      aria-invalid={Boolean(subjectError)}
                      aria-required="true"
                      autoComplete="off"
                      className={styles.subjectInput}
                      disabled={isBusy || isReadOnly}
                      id={ids.subject}
                      name="broadcast-subject"
                      onChange={(event) =>
                        dispatch({ type: "subject", value: event.target.value })
                      }
                      placeholder={copy.subjectPlaceholder}
                      type="text"
                      value={draft.subject}
                    />
                    <small
                      className={styles.subjectCounter}
                      data-over={
                        subjectLength > BROADCAST_SUBJECT_MAX_LENGTH ||
                        undefined
                      }
                      id={ids.subjectHint}
                    >
                      <span className={styles.visuallyHidden}>
                        {copy.subjectScreenReaderHint}{" "}
                      </span>
                      {subjectLength}/{BROADCAST_SUBJECT_MAX_LENGTH}
                    </small>
                  </span>
                </div>
                {subjectError ? (
                  <p className={styles.fieldError} id={ids.subjectError}>
                    {subjectError}
                  </p>
                ) : null}
              </div>

              <div className={styles.bodyLabelRow}>
                <span className={styles.bodyLabel} id={ids.contentLabel}>
                  {copy.contentLabel}
                  <i aria-hidden="true">*</i>
                </span>
                <small className={styles.bodyHint} id={ids.contentHint}>
                  {copy.contentHint}
                </small>
              </div>
              <NexusBroadcastEditor
                describedBy={
                  contentError
                    ? `${ids.contentHint} ${ids.contentError}`
                    : ids.contentHint
                }
                disabled={isBusy || isReadOnly}
                hasError={Boolean(contentError)}
                images={draft.images}
                initialContent={draft.content}
                key={editorKey}
                labelId={ids.contentLabel}
                onContentChange={handleContentChange}
                onImageAdd={handleImageAdd}
                editorRef={editorRef}
                subject={draft.subject}
              />
              {contentError ? (
                <p className={styles.fieldError} id={ids.contentError}>
                  {contentError}
                </p>
              ) : null}

              <footer className={styles.composerFooter}>
                <p>
                  <strong>
                    {fill(copy.wordCount, {
                      count: wordCount.toLocaleString(intl),
                    })}
                    {imageCount > 0
                      ? fill(copy.imageCountSuffix, {
                          count: imageCount.toLocaleString(intl),
                        })
                      : ""}
                  </strong>
                  <span>
                    {isDirty
                      ? copy.dirtyHint
                      : saved
                        ? fill(copy.savedVersionHint, {
                            version: saved.version.toLocaleString(intl),
                          })
                        : copy.startHint}
                  </span>
                </p>
                <NexusWorkspaceButton
                  disabled={isBusy || !canCompose || (!isDirty && !saved)}
                  onClick={() => setIsResetOpen(true)}
                  type="button"
                >
                  <NexusBroadcastIcon name="eraser" />
                  {copy.newDraftButton}
                </NexusWorkspaceButton>
              </footer>
            </section>

            <div className={styles.rail}>
              <NexusBroadcastRecipientsPanel
                headingId={ids.recipients}
                recipients={recipients}
              />
              <NexusBroadcastChecklistPanel
                headingId={ids.checklist}
                onResolve={resolveCheck}
                readiness={readiness}
              />
            </div>
          </div>

          <NexusBroadcastEmailPreview
            document={previewDocument}
            headingId={ids.preview}
            images={draft.images}
            recipientsLabel={recipientsLabel}
            subject={previewSubject}
          />

          {detail && detail.deliveries.length > 0 ? (
            <section
              aria-labelledby={`${technicalId}-results`}
              className={styles.deliveryPanel}
            >
              <div className={styles.refreshRow}>
                <h3 id={`${technicalId}-results`}>{copy.deliveriesTitle}</h3>
                <NexusWorkspaceButton
                  disabled={isBusy}
                  onClick={() => void refreshResults()}
                  type="button"
                >
                  {copy.refreshResultsButton}
                </NexusWorkspaceButton>
              </div>
              <ul className={styles.deliveryList}>
                {detail.deliveries.slice(0, deliveryLimit).map((delivery) => (
                  <li key={delivery.publicId}>
                    <strong>{delivery.email}</strong>
                    <span>{deliveryLabel(delivery, copy.deliveryLabels)}</span>
                    <small>
                      {delivery.kind === "test"
                        ? copy.kindTest
                        : copy.kindBroadcast}{" "}
                      · {delivery.subject} ·{" "}
                      {fill(copy.versionPrefix, {
                        version: delivery.messageVersion.toLocaleString(intl),
                      })}{" "}
                      · {new Date(delivery.requestedAt).toLocaleString(intl)}
                    </small>
                  </li>
                ))}
              </ul>
              {detail.deliveries.length > deliveryLimit ? (
                <NexusWorkspaceButton
                  onClick={() =>
                    setDeliveryLimit(
                      (limit) => limit + BROADCAST_DELIVERY_PAGE_SIZE,
                    )
                  }
                  type="button"
                >
                  {fill(copy.showNextDeliveriesButton, {
                    count: BROADCAST_DELIVERY_PAGE_SIZE.toLocaleString(intl),
                  })}
                </NexusWorkspaceButton>
              ) : null}
              {canCompose && detail.summary.failedCount > 0 ? (
                <NexusWorkspaceButton
                  disabled={isBusy}
                  onClick={() => setIsRetryOpen(true)}
                  type="button"
                >
                  {fill(copy.retryFailedButton, {
                    count: detail.summary.failedCount.toLocaleString(intl),
                  })}
                </NexusWorkspaceButton>
              ) : null}
            </section>
          ) : saved ? (
            <NexusWorkspaceButton
              disabled={isBusy}
              onClick={() => void refreshResults()}
              type="button"
            >
              {copy.refreshSendResultsButton}
            </NexusWorkspaceButton>
          ) : null}
        </>
      )}

      <p aria-live="polite" className={styles.visuallyHidden}>
        {announcement}
      </p>

      {isReviewOpen ? (
        <NexusBroadcastDialog
          closeLabel={copy.reviewCloseLabel}
          description={
            isTest
              ? copy.reviewTestDescription
              : copy.reviewBroadcastDescription
          }
          footer={
            <>
              <NexusWorkspaceButton
                disabled={isBusy}
                onClick={closeReview}
                type="button"
              >
                {copy.backToEditButton}
              </NexusWorkspaceButton>
              <NexusWorkspaceButton
                aria-describedby={
                  deliveryUnavailable ? ids.delivery : undefined
                }
                disabled={deliveryUnavailable || isBusy}
                onClick={() => void deliver()}
                tone="primary"
                type="button"
              >
                <NexusBroadcastIcon name="send" />
                {isBusy
                  ? copy.processingButton
                  : isTest
                    ? copy.sendTestConfirmButton
                    : copy.sendBroadcastConfirmButton}
              </NexusWorkspaceButton>
            </>
          }
          icon="send"
          onClose={() => {
            if (!isBusy) closeReview();
          }}
          title={isTest ? copy.reviewTestTitle : copy.reviewBroadcastTitle}
        >
          <dl className={styles.reviewSummary}>
            <div>
              <dt>{copy.reviewSubjectLabel}</dt>
              <dd>{draft.subject.trim()}</dd>
            </div>
            <div>
              <dt>{copy.reviewRecipientsLabel}</dt>
              <dd>
                {isTest
                  ? copy.reviewTestRecipientsValue
                  : fill(copy.reviewBroadcastRecipientsValue, {
                      count:
                        reviewedRecipients.addresses.length.toLocaleString(
                          intl,
                        ),
                    })}
              </dd>
            </div>
            <div>
              <dt>{copy.reviewSenderLabel}</dt>
              <dd>{reviewedRecipients.delivery.sender}</dd>
            </div>
            <div>
              <dt>{copy.reviewBodyLabel}</dt>
              <dd>
                {broadcastContentOverview(messageDocument, locale, text)} ·{" "}
                {fill(copy.wordCount, {
                  count: wordCount.toLocaleString(intl),
                })}
              </dd>
            </div>
          </dl>
          {isTest ? (
            <div className={styles.testFields}>
              {(
                [
                  { id: "primary", index: 0 },
                  { id: "secondary", index: 1 },
                ] as const
              ).map(({ id, index }) => (
                <NexusWorkspaceField
                  disabled={isBusy}
                  key={id}
                  label={fill(copy.testEmailFieldLabel, {
                    number: (index + 1).toLocaleString(intl),
                    optionalSuffix:
                      index === 1 ? copy.testEmailOptionalSuffix : "",
                  })}
                  maxLength={254}
                  onChange={(event) =>
                    setTestEmails((values) =>
                      values.map((value, current) =>
                        current === index ? event.target.value : value,
                      ),
                    )
                  }
                  type="email"
                  value={testEmails[index]}
                />
              ))}
            </div>
          ) : null}
          {error ? (
            <NexusWorkspaceNotice tone="danger">{error}</NexusWorkspaceNotice>
          ) : null}
          {deliveryUnavailable ? (
            <p className={styles.reviewNotice} id={ids.delivery}>
              <NexusBroadcastIcon name="alert" />
              <span>{copy.deliveryUnavailableNotice}</span>
            </p>
          ) : reviewedRecipients.delivery.mode === "capture" ? (
            <p className={styles.reviewNotice}>{copy.captureReviewNotice}</p>
          ) : null}
        </NexusBroadcastDialog>
      ) : null}

      {isResetOpen ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={copy.resetConfirmCancel}
          confirmLabel={copy.resetConfirmAction}
          description={copy.resetConfirmDescription}
          onCancel={() => setIsResetOpen(false)}
          onConfirm={resetDraft}
          title={copy.resetConfirmTitle}
          tone="warning"
        />
      ) : null}
      {isRetryOpen ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={copy.retryConfirmCancel}
          confirmLabel={copy.retryConfirmAction}
          description={copy.retryConfirmDescription}
          onCancel={() => {
            if (!isBusy) setIsRetryOpen(false);
          }}
          onConfirm={() => void retry()}
          title={copy.retryConfirmTitle}
          tone="warning"
        />
      ) : null}
    </>
  );
}
