"use client";

import { useRouter } from "next/navigation";
import {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import {
  NexusWorkspaceBackLink,
  NexusWorkspaceButton,
  NexusWorkspaceLinkButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspaceFormField } from "@/components/workspace/workspace-form-field";
import { NexusWorkspaceLoading } from "@/components/workspace/workspace-loading";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceNoAccess } from "@/components/workspace/workspace-state";
import { useNexusWorkspaceUnsavedChanges } from "@/components/workspace/workspace-unsaved-changes";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";
import { pageText as workspacePageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import {
  deleteManualSubmissionDraft,
  getManualSubmissionDraft,
  listManualSubmissionRevisions,
  type ManualSubmissionRevision,
  saveManualSubmissionDraft,
} from "@/lib/api-submissions";
import type { AuditReviewRecord } from "@/shared/review-session/audit-review-content";
import {
  createEmptyManualSubmissionValues,
  type ManualFieldDefinition,
  type ManualSubmissionDomain,
  type ManualSubmissionValues,
  manualKmSuggestion,
  manualReportedQuarterField,
  manualSubmissionDefinitions,
  manualSubtype,
  manualSubtypeFields,
  validateManualSubmissionFields,
} from "@/shared/review-session/manual-submission-model";
import { manualSubmissionRoutes } from "@/shared/review-session/manual-submission-routes";
import {
  manualSubmissionFieldErrors,
  manualSubmissionRevisionValues,
  submitNexusManualSubmission,
} from "@/shared/review-session/manual-submission-server";
import { manualSubmissionText } from "@/shared/review-session/manual-submission-text";
import { useNexusReviewSession } from "@/shared/review-session/review-session";
import styles from "./manual-submission.module.css";
import { NexusManualSubmissionSuccess } from "./manual-submission-success";
import { SpreadsheetImportPanel } from "./spreadsheet-import-panel";

type NexusManualSubmissionPageProps = {
  domain: ManualSubmissionDomain;
  revisionId?: string;
};

const involvementFieldKeys = new Set([
  "authors",
  "authorRole",
  "bhtMembers",
  "creators",
  "delegationLead",
  "externalCollaborators",
  "applicants",
  "lecturer",
  "mentors",
  "participantRef",
  "primaryParty",
  "relatedPeople",
  "speakerName",
  "studentNumber",
  "studentTeam",
  "team",
]);

const commonFieldKeys = new Set([
  "evidenceUrl",
  "evaluationPeriod",
  "note",
  "recordType",
  "reportedQuarter",
  "title",
]);

type StoredManualDraft = {
  savedAt: string;
  values: ManualSubmissionValues;
};

/** The tab outlives a sign-out, so the key names the account the draft belongs to. */
function draftStorageKey(accountId: string, domain: ManualSubmissionDomain) {
  return `bht-nexus:manual-submission:${accountId}:${domain}`;
}

function serializedValues(values: ManualSubmissionValues) {
  return JSON.stringify(values);
}

function SuggestionIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M9 18h6M10 21h4" />
      <path d="M8.2 14.7a7 7 0 1 1 7.6 0c-.7.5-.8 1.1-.8 1.3H9c0-.2-.1-.8-.8-1.3Z" />
    </svg>
  );
}

function ReviewIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M7 4.5h7l3 3V19H7z" />
      <path d="M14 4.5V8h3M10 12h4M10 15h4" />
      <circle cx="7.5" cy="16.5" r="3.5" />
      <path d="m6.2 16.5.9.9 1.8-2" />
    </svg>
  );
}

function LinkEvidenceIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="M9.5 14.5 14.5 9" />
      <path d="M7.2 17.3 5.7 18.8a3.4 3.4 0 0 1-4.8-4.8l4-4a3.4 3.4 0 0 1 4.8 0" />
      <path d="m16.8 6.7 1.5-1.5A3.4 3.4 0 0 1 23.1 10l-4 4a3.4 3.4 0 0 1-4.8 0" />
    </svg>
  );
}

function SendIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 20 20">
      <path d="m3 9.3 13-5-4.8 12.8-2.1-5.7zM9.1 11.4 16 4.3" />
    </svg>
  );
}

function ManualField({
  disabled,
  error,
  field,
  locale,
  onChange,
  value,
}: {
  disabled?: boolean;
  error?: string;
  field: ManualFieldDefinition;
  locale: Locale;
  onChange: (
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) => void;
  value: string;
}) {
  const controlId = `manual-${field.key}`;
  return (
    <NexusWorkspaceFormField
      disabled={disabled}
      locale={locale}
      error={error}
      hint={field.hint}
      id={controlId}
      inputMode={field.money ? "numeric" : undefined}
      label={field.label}
      min={field.min}
      name={field.key}
      onChange={onChange}
      options={field.choices}
      placeholder={field.placeholder}
      required={field.required}
      type={field.type}
      value={value}
      wide={field.wide}
    />
  );
}

function FormSection({
  children,
  number,
  title,
}: {
  children: ReactNode;
  number: number;
  title: string;
}) {
  return (
    <section className={styles.formSection}>
      <h3>
        {number}. {title}
      </h3>
      {children}
    </section>
  );
}

function ChecklistItem({
  completed,
  current,
  label,
  total,
}: {
  completed: number;
  current: boolean;
  label: string;
  total: number;
}) {
  return (
    <li>
      <span aria-hidden="true" data-complete={current || undefined}>
        {current ? "✓" : ""}
      </span>
      <p>{label}</p>
      <b>
        {completed}/{total}
      </b>
    </li>
  );
}

export function NexusManualSubmissionPage({
  domain,
  revisionId,
}: NexusManualSubmissionPageProps) {
  const locale = useLocale();
  const text = manualSubmissionText(locale);
  const { capabilities } = useNexusReviewSession();
  const [revisions, setRevisions] = useState<ManualSubmissionRevision[]>();
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!capabilities.canSubmitRecord) return;
    let active = true;
    listManualSubmissionRevisions(domain)
      .then((entries) => {
        if (active) setRevisions(entries);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [capabilities.canSubmitRecord, domain]);

  if (!revisionId || !capabilities.canSubmitRecord) {
    return (
      <ManualSubmissionForm
        domain={domain}
        revisionListError={loadError}
        revisions={revisions}
      />
    );
  }

  const route = manualSubmissionRoutes(locale)[domain];
  const revision = revisions?.find((entry) => entry.publicId === revisionId);
  if (revision && manualSubtype(text, domain, revision.recordType)) {
    return <ManualSubmissionForm domain={domain} revision={revision} />;
  }
  return (
    <NexusWorkspacePage
      title={text.revision.title}
      titleId="manual-submission-revision-title"
    >
      <NexusWorkspaceBackLink
        href={route.formHref}
        label={text.revision.back}
      />
      {revisions || loadError ? (
        <NexusWorkspaceNotice tone="danger">
          {loadError ? text.revision.loadError : text.revision.unavailable}
        </NexusWorkspaceNotice>
      ) : (
        <NexusWorkspaceLoading label={text.revision.loading} />
      )}
    </NexusWorkspacePage>
  );
}

function ManualSubmissionForm({
  domain,
  revision,
  revisionListError,
  revisions,
}: {
  domain: ManualSubmissionDomain;
  revision?: ManualSubmissionRevision;
  revisionListError?: boolean;
  revisions?: ManualSubmissionRevision[];
}) {
  const locale = useLocale();
  const text = manualSubmissionText(locale);
  const pageText = text.page;
  const router = useRouter();
  const definition = manualSubmissionDefinitions(text)[domain];
  const route = manualSubmissionRoutes(locale)[domain];
  const returnHref = revision ? route.formHref : route.officialHref;
  const { actor, capabilities } = useNexusReviewSession();
  const storageKey = draftStorageKey(actor.id, domain);
  const [values, setValues] = useState<ManualSubmissionValues>(() =>
    revision
      ? manualSubmissionRevisionValues(revision)
      : createEmptyManualSubmissionValues(),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submittedRecord, setSubmittedRecord] =
    useState<AuditReviewRecord | null>(null);
  const [reviewHref, setReviewHref] = useState<string>();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string>();
  const [entryMode, setEntryMode] = useState<"form" | "spreadsheet">("form");
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [draftRestored, setDraftRestored] = useState(false);
  const [draftNotice, setDraftNotice] = useState<{
    message: string;
    tone: "danger" | "success";
  }>();
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [storageReady, setStorageReady] = useState(Boolean(revision));
  const [savedSnapshot, setSavedSnapshot] = useState(() =>
    serializedValues(values),
  );
  /** Set when the stored draft is removed, so the autosave that was still pending does not write it back. */
  const draftRemoved = useRef(false);
  const subtype = manualSubtype(text, domain, values.recordType);
  const kmSuggestion = useMemo(
    () => manualKmSuggestion(text, domain, values),
    [domain, text, values],
  );
  const reportedQuarterField = useMemo(
    () => manualReportedQuarterField(text),
    [text],
  );
  const informationFields = (subtype?.fields ?? []).filter(
    (field) => !involvementFieldKeys.has(field.key),
  );
  const involvementFields = (subtype?.fields ?? []).filter((field) =>
    involvementFieldKeys.has(field.key),
  );
  const firstPublicationInformationField =
    domain === "publication"
      ? informationFields.find(
          (field) => field.key === "venue" || field.key === "publisher",
        )
      : undefined;
  const remainingInformationFields = informationFields
    .filter((field) => field !== firstPublicationInformationField)
    .sort((left, right) => {
      if (domain !== "publication") return 0;
      if (left.key === "identifier") return -1;
      if (right.key === "identifier") return 1;
      return 0;
    });
  const titleRequired = Boolean(
    subtype && subtype.titleRequired !== false && !subtype.titleOptional,
  );
  const titleVisible = Boolean(
    subtype && (subtype.titleRequired !== false || subtype.titleOptional),
  );
  const titleFieldLabel =
    subtype?.titleFieldLabel ?? definition.titleFieldLabel;
  const titlePlaceholder =
    subtype?.titlePlaceholder ?? definition.titlePlaceholder;
  const identityKeys = subtype
    ? [...(titleRequired ? ["title"] : []), "recordType", "evaluationPeriod"]
    : ["recordType"];
  const identityCompleted = identityKeys.filter((key) =>
    values[key]?.trim(),
  ).length;
  const requiredInformationFields = informationFields.filter(
    (field) => field.required,
  );
  const requiredInvolvementFields = involvementFields.filter(
    (field) => field.required,
  );
  const informationCompleted = requiredInformationFields.filter((field) =>
    values[field.key]?.trim(),
  ).length;
  const involvementCompleted = requiredInvolvementFields.filter((field) =>
    values[field.key]?.trim(),
  ).length;
  const informationTotal =
    identityKeys.length + requiredInformationFields.length;
  const completedInformationTotal = identityCompleted + informationCompleted;
  const evidenceCompleted = values.evidenceUrl.trim() ? 1 : 0;
  const evaluationCompleted = values.recordType ? 1 : 0;
  const completedCount =
    completedInformationTotal +
    involvementCompleted +
    evidenceCompleted +
    evaluationCompleted;
  const totalCount =
    informationTotal + requiredInvolvementFields.length + 1 + 1;
  const formFieldOrder = [
    "recordType",
    ...(titleVisible ? ["title"] : []),
    ...(firstPublicationInformationField
      ? [firstPublicationInformationField.key]
      : []),
    "evaluationPeriod",
    "reportedQuarter",
    ...remainingInformationFields.map((field) => field.key),
    ...involvementFields.map((field) => field.key),
    "evidenceUrl",
    "note",
  ];
  const completionPercentage = Math.round(
    (completedCount / Math.max(totalCount, 1)) * 100,
  );
  const isDirty = serializedValues(values) !== savedSnapshot;

  useEffect(() => {
    if (revision) return;
    const stored = sessionStorage.getItem(storageKey);
    if (stored) {
      try {
        const draft = JSON.parse(stored) as StoredManualDraft;
        const legacyValues = draft.values as ManualSubmissionValues & {
          year?: string;
        };
        const restoredValues = {
          ...createEmptyManualSubmissionValues(),
          ...legacyValues,
          evaluationPeriod:
            legacyValues.evaluationPeriod || legacyValues.year || "",
        };
        delete restoredValues.year;
        const knownSubtype = manualSubtype(
          text,
          domain,
          restoredValues.recordType,
        );
        if (knownSubtype || restoredValues.recordType === "") {
          setValues(restoredValues);
          setDraftSavedAt(draft.savedAt);
          setDraftRestored(true);
          setSavedSnapshot(serializedValues(restoredValues));
        }
      } catch {
        sessionStorage.removeItem(storageKey);
      }
    }
    setStorageReady(true);
  }, [domain, revision, storageKey, text]);

  useEffect(() => {
    if (revision || !storageReady) return;
    if (sessionStorage.getItem(storageKey)) return;
    let cancelled = false;
    getManualSubmissionDraft(domain)
      .then((draft) => {
        if (cancelled || !draft) return;
        const restoredValues = {
          ...createEmptyManualSubmissionValues(),
          ...draft.values,
        };
        const knownSubtype = manualSubtype(
          text,
          domain,
          restoredValues.recordType,
        );
        if (!knownSubtype && restoredValues.recordType !== "") return;
        setValues(restoredValues);
        setSavedSnapshot(serializedValues(restoredValues));
        setDraftSavedAt(
          fill(pageText.draftFromServer, {
            time: new Intl.DateTimeFormat(INTL_LOCALE[locale], {
              dateStyle: "medium",
              timeStyle: "short",
            }).format(new Date(draft.updatedAt)),
          }),
        );
        setDraftRestored(true);
      })
      .catch(() => {
        if (cancelled) return;
        setDraftNotice({ message: pageText.draftLoadError, tone: "danger" });
      });
    return () => {
      cancelled = true;
    };
  }, [
    domain,
    locale,
    pageText.draftFromServer,
    pageText.draftLoadError,
    revision,
    storageKey,
    storageReady,
    text,
  ]);

  useEffect(() => {
    draftRemoved.current = false;
    if (revision || !storageReady || submittedRecord || !isDirty) return;

    const persist = (updateUi = true) => {
      if (draftRemoved.current || !isDirty) return;
      const savedAt = fill(pageText.autosavedLocal, {
        time: new Intl.DateTimeFormat(INTL_LOCALE[locale], {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date()),
      });
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ savedAt, values } satisfies StoredManualDraft),
      );
      if (updateUi) {
        setDraftSavedAt(savedAt);
      }
    };
    const timer = window.setTimeout(persist, 350);

    return () => {
      window.clearTimeout(timer);
      persist(false);
    };
  }, [
    isDirty,
    locale,
    pageText.autosavedLocal,
    revision,
    storageKey,
    storageReady,
    submittedRecord,
    values,
  ]);

  useEffect(() => {
    if (!storageReady || !isDirty) return;
    const guardExit = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", guardExit);
    return () => window.removeEventListener("beforeunload", guardExit);
  }, [isDirty, storageReady]);

  function resetJourney() {
    const emptyValues = createEmptyManualSubmissionValues();
    setValues(emptyValues);
    setErrors({});
    setSubmittedRecord(null);
    setReviewHref(undefined);
    setSubmitError(undefined);
    setDraftSavedAt(null);
    setDraftRestored(false);
    draftRemoved.current = true;
    setSavedSnapshot(serializedValues(emptyValues));
    sessionStorage.removeItem(storageKey);
  }

  function changeValue(
    event: ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >,
  ) {
    const { name, value } = event.currentTarget;
    setValues((current) => {
      if (name !== "recordType") return { ...current, [name]: value };

      const previousSubtypeFields = manualSubtypeFields(
        text,
        domain,
        current.recordType,
      );
      const nextSubtypeFields = new Map(
        manualSubtypeFields(text, domain, value).map((field) => [
          field.key,
          field,
        ]),
      );
      const next: ManualSubmissionValues = { ...current, recordType: value };
      for (const previousField of previousSubtypeFields) {
        const nextField = nextSubtypeFields.get(previousField.key);
        const semanticallyCompatible =
          nextField &&
          nextField.label === previousField.label &&
          nextField.type === previousField.type;
        if (
          !commonFieldKeys.has(previousField.key) &&
          !semanticallyCompatible
        ) {
          delete next[previousField.key];
        }
      }
      return next;
    });
    setDraftSavedAt(null);
    setDraftRestored(false);
    setErrors((current) => {
      const next = { ...current };
      if (name === "recordType") {
        for (const key of Object.keys(next)) {
          if (!commonFieldKeys.has(key)) delete next[key];
        }
      } else {
        delete next[name];
      }
      return next;
    });
  }

  async function saveDraft() {
    if (isSavingDraft) return;
    setIsSavingDraft(true);
    setDraftNotice(undefined);
    try {
      const saved = await saveManualSubmissionDraft(domain, values);
      const savedAt = fill(pageText.savedOnServer, {
        time: new Intl.DateTimeFormat(INTL_LOCALE[locale], {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date(saved.updatedAt)),
      });
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({ savedAt, values } satisfies StoredManualDraft),
      );
      setSavedSnapshot(serializedValues(values));
      setDraftSavedAt(savedAt);
      setDraftRestored(false);
      setDraftNotice({
        message: pageText.draftSavedMessage,
        tone: "success",
      });
    } catch (error) {
      setDraftNotice({
        message: apiErrorMessage(error, pageText.draftSaveError, locale),
        tone: "danger",
      });
    } finally {
      setIsSavingDraft(false);
    }
  }

  async function deleteDraft() {
    setDraftNotice(undefined);
    try {
      await deleteManualSubmissionDraft(domain);
      resetJourney();
    } catch (error) {
      setDraftNotice({
        message: apiErrorMessage(error, pageText.draftDeleteError, locale),
        tone: "danger",
      });
    }
  }

  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);

  useNexusWorkspaceUnsavedChanges({
    confirmLabel: workspacePageText(locale).common.discardChanges,
    description: pageText.confirmCancel,
    isDirty: storageReady && isDirty && !submittedRecord,
    title: workspacePageText(locale).common.discardChanges,
  });

  function cancelSubmission() {
    if (isDirty) {
      setConfirmCancelOpen(true);
      return;
    }
    router.push(returnHref);
  }

  function focusFirstError(fieldErrors: Record<string, string>) {
    const firstErrorKey =
      formFieldOrder.find((key) => fieldErrors[key]) ??
      Object.keys(fieldErrors)[0];
    requestAnimationFrame(() => {
      const field = document.getElementById(`manual-${firstErrorKey}`);
      field?.focus();
      // The action bar is fixed to the bottom and would cover a field focused at the edge.
      field?.scrollIntoView({ block: "center" });
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    const nextErrors = validateManualSubmissionFields(
      text,
      domain,
      values,
      "all",
    );
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      focusFirstError(nextErrors);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(undefined);
    try {
      const result = await submitNexusManualSubmission({
        actor,
        domain,
        locale,
        revision,
        values,
      });
      draftRemoved.current = true;
      if (!revision) {
        sessionStorage.removeItem(storageKey);
        deleteManualSubmissionDraft(domain).catch(() => undefined);
      }
      setSavedSnapshot(serializedValues(values));
      setReviewHref(result.reviewHref);
      setSubmittedRecord(result.record);
      document.getElementById("main-content")?.focus({ preventScroll: true });
      document.scrollingElement?.scrollTo({ behavior: "smooth", top: 0 });
    } catch (error) {
      const fieldErrors = manualSubmissionFieldErrors(error);
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
        focusFirstError(fieldErrors);
      }
      setSubmitError(apiErrorMessage(error, pageText.submitError, locale));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!capabilities.canSubmitRecord) {
    return (
      <NexusWorkspacePage
        description={definition.description}
        descriptionId="manual-submission-no-access-description"
        title={definition.title}
        titleId="manual-submission-no-access-title"
      >
        <NexusWorkspaceNoAccess
          locale={locale}
          description={pageText.noAccessDescription}
          returnHref={route.officialHref}
          returnLabel={fill(pageText.returnToOfficial, {
            label: route.officialLabel,
          })}
          title={pageText.noAccessTitle}
        />
      </NexusWorkspacePage>
    );
  }

  if (submittedRecord) {
    if (revision) {
      return (
        <NexusWorkspacePage
          title={text.revision.success}
          titleId="manual-submission-revision-success-title"
        >
          <NexusWorkspaceLinkButton href={route.formHref}>
            {text.revision.back}
          </NexusWorkspaceLinkButton>
        </NexusWorkspacePage>
      );
    }
    return (
      <NexusManualSubmissionSuccess
        kmSuggestion={kmSuggestion}
        noun={definition.noun}
        officialHref={route.officialHref}
        officialLabel={route.officialLabel}
        onReset={resetJourney}
        record={submittedRecord}
        reviewHref={reviewHref}
        subtypeLabel={subtype?.label ?? submittedRecord.typeLabel}
        titleLabel={definition.titleFieldLabel}
      />
    );
  }

  return (
    <section
      aria-labelledby="manual-submission-page-title"
      className={styles.page}
    >
      <header className={styles.pageHeader}>
        <NexusWorkspaceBackLink
          href={returnHref}
          label={
            revision
              ? text.revision.back
              : fill(pageText.returnToOfficial, {
                  label: route.officialLabel,
                })
          }
        />
        <h2 id="manual-submission-page-title">
          {revision ? text.revision.edit : definition.title}
        </h2>
        {revision ? (
          <>
            <p>
              {revision.title} ({revision.receiptNumber})
            </p>
            {revision.reason ? (
              <NexusWorkspaceNotice>
                <strong>{text.revision.feedback}</strong>
                <br />
                {revision.reason}
              </NexusWorkspaceNotice>
            ) : null}
          </>
        ) : (
          <div className={styles.importModeTabs}>
            <NexusWorkspaceButton
              onClick={() => setEntryMode("form")}
              tone={entryMode === "form" ? "primary" : "secondary"}
              type="button"
            >
              {text.spreadsheetImport.singleFormTab}
            </NexusWorkspaceButton>
            <NexusWorkspaceButton
              onClick={() => setEntryMode("spreadsheet")}
              tone={entryMode === "spreadsheet" ? "primary" : "secondary"}
              type="button"
            >
              {text.spreadsheetImport.spreadsheetTab}
            </NexusWorkspaceButton>
          </div>
        )}
      </header>

      {revisions?.length ? (
        <section
          aria-labelledby="manual-submission-revisions-title"
          className={styles.summaryCard}
        >
          <h3 id="manual-submission-revisions-title">{text.revision.title}</h3>
          <ul>
            {revisions.map((entry) => (
              <li key={entry.publicId}>
                <NexusWorkspaceLinkButton
                  href={`${route.formHref}?revision=${encodeURIComponent(entry.publicId)}`}
                >
                  {entry.title === entry.receiptNumber
                    ? entry.title
                    : `${entry.title} (${entry.receiptNumber})`}
                </NexusWorkspaceLinkButton>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {revisionListError ? (
        <NexusWorkspaceNotice tone="danger">
          {text.revision.loadError}
        </NexusWorkspaceNotice>
      ) : null}

      {entryMode === "spreadsheet" ? (
        <SpreadsheetImportPanel domain={domain} noun={definition.noun} />
      ) : (
        <>
          {draftRestored ? (
            <NexusWorkspaceNotice>
              {pageText.draftRestoredNotice}
            </NexusWorkspaceNotice>
          ) : null}

          {draftNotice ? (
            <NexusWorkspaceNotice tone={draftNotice.tone}>
              {draftNotice.message}
            </NexusWorkspaceNotice>
          ) : null}

          <form className={styles.form} noValidate onSubmit={handleSubmit}>
            <div className={styles.contentGrid}>
              <div className={styles.sectionStack}>
                <FormSection
                  number={1}
                  title={fill(pageText.sectionInfo, {
                    label: route.officialLabel,
                  })}
                >
                  <div className={styles.fieldGrid}>
                    <ManualField
                      disabled={Boolean(revision)}
                      error={errors.recordType}
                      field={{
                        choices: definition.subtypes.map((item) => ({
                          label: item.label,
                          value: item.id,
                        })),
                        key: "recordType",
                        label: fill(text.fields.recordType.label, {
                          noun: definition.noun,
                        }),
                        required: true,
                        type: "select",
                      }}
                      locale={locale}
                      onChange={changeValue}
                      value={values.recordType}
                    />
                    {subtype ? (
                      <>
                        {titleVisible ? (
                          <ManualField
                            error={errors.title}
                            field={{
                              key: "title",
                              label: titleFieldLabel,
                              placeholder: titlePlaceholder,
                              required: titleRequired,
                              type: "text",
                            }}
                            locale={locale}
                            onChange={changeValue}
                            value={values.title}
                          />
                        ) : null}
                        {firstPublicationInformationField ? (
                          <ManualField
                            error={errors[firstPublicationInformationField.key]}
                            field={{
                              ...firstPublicationInformationField,
                              wide: false,
                            }}
                            locale={locale}
                            onChange={changeValue}
                            value={
                              values[firstPublicationInformationField.key] ?? ""
                            }
                          />
                        ) : null}
                        <ManualField
                          error={errors.evaluationPeriod}
                          field={{
                            hint: text.fields.evaluationPeriod.hint,
                            key: "evaluationPeriod",
                            label: text.fields.evaluationPeriod.label,
                            min: "2000",
                            placeholder:
                              text.fields.evaluationPeriod.placeholder,
                            required: true,
                            type: "number",
                          }}
                          locale={locale}
                          onChange={changeValue}
                          value={values.evaluationPeriod}
                        />
                        <ManualField
                          error={errors.reportedQuarter}
                          field={reportedQuarterField}
                          locale={locale}
                          onChange={changeValue}
                          value={values.reportedQuarter ?? ""}
                        />
                        {remainingInformationFields.map((field) => (
                          <ManualField
                            error={errors[field.key]}
                            field={field}
                            key={field.key}
                            locale={locale}
                            onChange={changeValue}
                            value={values[field.key] ?? ""}
                          />
                        ))}
                      </>
                    ) : (
                      <p className={styles.sectionPlaceholder}>
                        {pageText.selectRecordTypeFirst}
                      </p>
                    )}
                  </div>
                </FormSection>

                <FormSection
                  number={2}
                  title={
                    domain === "publication"
                      ? pageText.sectionPublicationInvolvement
                      : pageText.sectionOtherInvolvement
                  }
                >
                  {involvementFields.length > 0 ? (
                    <div className={styles.fieldGrid}>
                      {involvementFields.map((field) => (
                        <ManualField
                          error={errors[field.key]}
                          field={field}
                          key={field.key}
                          locale={locale}
                          onChange={changeValue}
                          value={values[field.key] ?? ""}
                        />
                      ))}
                    </div>
                  ) : (
                    <p className={styles.sectionPlaceholder}>
                      {subtype
                        ? pageText.noExtraInvolvement
                        : pageText.selectForInvolvement}
                    </p>
                  )}
                </FormSection>

                <FormSection number={3} title={pageText.sectionEvidence}>
                  {subtype ? (
                    <div className={styles.fieldGrid}>
                      <ManualField
                        error={errors.evidenceUrl}
                        field={{
                          key: "evidenceUrl",
                          label: text.fields.evidenceUrl.label,
                          placeholder: text.fields.evidenceUrl.placeholder,
                          required: true,
                          type: "url",
                        }}
                        locale={locale}
                        onChange={changeValue}
                        value={values.evidenceUrl}
                      />
                      <div className={styles.evidenceGuide}>
                        <span>{pageText.evidenceAccessLabel}</span>
                        <div>
                          <span className={styles.evidenceGuideIcon}>
                            <LinkEvidenceIcon />
                          </span>
                          <p>
                            <strong>{pageText.evidenceAccessTitle}</strong>
                          </p>
                        </div>
                      </div>
                      <ManualField
                        error={errors.note}
                        field={{
                          key: "note",
                          label: text.fields.note.label,
                          placeholder: text.fields.note.placeholder,
                          required: false,
                          type: "textarea",
                          wide: true,
                        }}
                        locale={locale}
                        onChange={changeValue}
                        value={values.note}
                      />
                    </div>
                  ) : (
                    <p className={styles.sectionPlaceholder}>
                      {pageText.selectForEvidence}
                    </p>
                  )}
                </FormSection>

                <FormSection number={4} title={pageText.sectionEvaluation}>
                  {subtype ? (
                    <div
                      aria-live="polite"
                      className={styles.suggestion}
                      data-available={Boolean(kmSuggestion)}
                    >
                      <span className={styles.suggestionIcon}>
                        <SuggestionIcon />
                      </span>
                      <div>
                        {kmSuggestion ? (
                          <>
                            <span>
                              {fill(pageText.suggestedIndicator, {
                                id: kmSuggestion.indicator.id,
                                label: kmSuggestion.indicator.label,
                              })}
                            </span>
                            <b>{pageText.verifiedInReview}</b>
                            <p>{kmSuggestion.reason}</p>
                          </>
                        ) : (
                          <>
                            <span>{pageText.noKmSuggestion}</span>
                            <b>{pageText.stillSubmittable}</b>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <p className={styles.sectionPlaceholder}>
                      {pageText.selectForEvaluation}
                    </p>
                  )}
                </FormSection>
              </div>

              <aside className={styles.summaryRail}>
                <section className={styles.summaryCard}>
                  <h3>{pageText.summaryTitle}</h3>
                  {revision ? null : (
                    <div className={styles.draftStatus}>
                      <span>{pageText.draftLabel}</span>
                      <p>{draftSavedAt ?? pageText.notSentToReview}</p>
                    </div>
                  )}
                  <div className={styles.progressHeader}>
                    <span>{pageText.completenessLabel}</span>
                    <strong>{completionPercentage}%</strong>
                  </div>
                  <div
                    aria-label={fill(pageText.completenessAria, {
                      percent: completionPercentage,
                    })}
                    aria-valuemax={100}
                    aria-valuemin={0}
                    aria-valuenow={completionPercentage}
                    className={styles.progressTrack}
                    role="progressbar"
                  >
                    <span style={{ width: `${completionPercentage}%` }} />
                  </div>
                  <div className={styles.summaryDivider} />
                  <h4>{pageText.checklistTitle}</h4>
                  <ul className={styles.checklist}>
                    <ChecklistItem
                      completed={completedInformationTotal}
                      current={completedInformationTotal === informationTotal}
                      label={fill(pageText.checklistInfo, {
                        noun: definition.noun,
                      })}
                      total={informationTotal}
                    />
                    <ChecklistItem
                      completed={involvementCompleted}
                      current={
                        requiredInvolvementFields.length > 0 &&
                        involvementCompleted ===
                          requiredInvolvementFields.length
                      }
                      label={
                        domain === "publication"
                          ? pageText.checklistPublicationInvolvement
                          : pageText.checklistOtherInvolvement
                      }
                      total={requiredInvolvementFields.length}
                    />
                    <ChecklistItem
                      completed={evidenceCompleted}
                      current={evidenceCompleted === 1}
                      label={pageText.checklistEvidence}
                      total={1}
                    />
                    <ChecklistItem
                      completed={evaluationCompleted}
                      current={evaluationCompleted === 1}
                      label={pageText.checklistEvaluation}
                      total={1}
                    />
                  </ul>
                </section>
              </aside>
            </div>

            <footer className={styles.actionBar}>
              <div className={styles.actionNotice}>
                {submitError ? (
                  <NexusWorkspaceNotice tone="danger">
                    {submitError}
                  </NexusWorkspaceNotice>
                ) : null}
              </div>
              <div className={styles.actionButtons}>
                <button
                  className={styles.cancelButton}
                  onClick={cancelSubmission}
                  type="button"
                >
                  {pageText.cancelButton}
                </button>
                {revision ? null : (
                  <>
                    {draftRestored || draftSavedAt ? (
                      <button
                        className={styles.cancelButton}
                        onClick={deleteDraft}
                        type="button"
                      >
                        {pageText.deleteDraftButton}
                      </button>
                    ) : null}
                    <NexusWorkspaceButton
                      disabled={isSavingDraft}
                      onClick={saveDraft}
                      type="button"
                    >
                      {isSavingDraft
                        ? pageText.savingDraft
                        : pageText.saveDraftButton}
                    </NexusWorkspaceButton>
                  </>
                )}
                <NexusWorkspaceButton
                  disabled={isSubmitting}
                  tone="primary"
                  type="submit"
                >
                  <span className={styles.sendIcon}>
                    <SendIcon />
                  </span>
                  {isSubmitting
                    ? pageText.submitting
                    : revision
                      ? text.revision.send
                      : pageText.submitButton}
                </NexusWorkspaceButton>
              </div>
            </footer>
          </form>
        </>
      )}

      {confirmCancelOpen ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={workspacePageText(locale).common.continueEditing}
          confirmLabel={workspacePageText(locale).common.discardChanges}
          description={pageText.confirmCancel}
          onCancel={() => setConfirmCancelOpen(false)}
          onConfirm={() => {
            setConfirmCancelOpen(false);
            router.push(returnHref);
          }}
          title={workspacePageText(locale).common.discardChanges}
          tone="warning"
        />
      ) : null}
    </section>
  );
}
