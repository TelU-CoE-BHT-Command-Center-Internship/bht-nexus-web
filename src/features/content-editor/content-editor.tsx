"use client";

import { useCallback, useId, useMemo, useRef, useState } from "react";
import type { NexusContentCapabilities } from "@/components/shell/workspace-access";
import { NexusWorkspaceConfirmDialog } from "@/components/workspace/workspace-confirm-dialog";
import {
  NexusWorkspaceButton,
  NexusWorkspaceCard,
  NexusWorkspaceLoadError,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { NexusWorkspacePage } from "@/components/workspace/workspace-page";
import { NexusWorkspaceState } from "@/components/workspace/workspace-state";
import { useNexusWorkspaceUnsavedChanges } from "@/components/workspace/workspace-unsaved-changes";
import { fill } from "@/i18n/fill";
import { pageText } from "@/i18n/page-text";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import {
  type ContentJsonDocument,
  type ContentJsonValue,
  type ContentListEntry,
  discardContentDraft,
  getContentFile,
  listContentFiles,
  publishContentDrafts,
  saveContentDraft,
} from "@/lib/api-content";
import { useLoadEffect } from "@/lib/use-load-effect";
import styles from "./content-editor.module.css";
import {
  type ContentEditorText,
  contentEditorText,
} from "./content-editor-text";
import {
  cloneBlankItem,
  formatFieldLabel,
  isBilingualText,
  isImageField,
  isRecord,
  LAYOUT_ENUM_OPTIONS,
  layoutBlockOfType,
  validateContentDocument,
} from "./content-schema";
import { ImageUpload } from "./image-upload";

type NexusContentEditorProps = {
  capabilities: NexusContentCapabilities;
};

function NodeEditor({
  disabled,
  fieldName = "",
  fileKey,
  label,
  onChange,
  onUploading,
  path,
  text,
  value,
}: {
  disabled: boolean;
  fieldName?: string;
  fileKey: string;
  label: string;
  onChange: (next: ContentJsonValue) => void;
  onUploading: (uploading: boolean) => void;
  path: string;
  text: ContentEditorText;
  value: ContentJsonValue;
}) {
  const locale = useLocale();
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const nextIdRef = useRef(0);
  const keysRef = useRef<string[]>([]);
  const baseId = useId();

  if (isBilingualText(value)) {
    const useTextarea = value.id.length > 72 || value.en.length > 72;
    const idField = `${baseId}-id`;
    const enField = `${baseId}-en`;
    return (
      <div className={styles.fieldRow}>
        <span className={styles.fieldLabel}>{label}</span>
        <div className={styles.bilingualGrid}>
          <div className={styles.fieldRow}>
            <label className={styles.fieldHint} htmlFor={idField}>
              {text.indonesianLabel}
            </label>
            {useTextarea ? (
              <textarea
                className={styles.textarea}
                disabled={disabled}
                id={idField}
                onChange={(event) =>
                  onChange({ ...value, id: event.target.value })
                }
                value={value.id}
              />
            ) : (
              <input
                className={styles.input}
                disabled={disabled}
                id={idField}
                onChange={(event) =>
                  onChange({ ...value, id: event.target.value })
                }
                type="text"
                value={value.id}
              />
            )}
          </div>
          <div className={styles.fieldRow}>
            <label className={styles.fieldHint} htmlFor={enField}>
              {text.englishLabel}
            </label>
            {useTextarea ? (
              <textarea
                className={styles.textarea}
                disabled={disabled}
                id={enField}
                onChange={(event) =>
                  onChange({ ...value, en: event.target.value })
                }
                value={value.en}
              />
            ) : (
              <input
                className={styles.input}
                disabled={disabled}
                id={enField}
                onChange={(event) =>
                  onChange({ ...value, en: event.target.value })
                }
                type="text"
                value={value.en}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  if (value === null) {
    return (
      <div className={styles.fieldRow}>
        <span className={styles.fieldLabel}>{label}</span>
        <div>
          <button
            className={styles.miniButton}
            disabled={disabled}
            onClick={() => onChange("")}
            type="button"
          >
            {text.setValue}
          </button>
        </div>
      </div>
    );
  }

  if (typeof value === "boolean") {
    return (
      <label className={styles.fieldRow}>
        <span className={styles.fieldLabel}>{label}</span>
        <input
          checked={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          type="checkbox"
        />
      </label>
    );
  }

  if (typeof value === "number") {
    return (
      <label className={styles.fieldRow}>
        <span className={styles.fieldLabel}>{label}</span>
        <input
          className={styles.input}
          disabled={disabled}
          onChange={(event) => {
            const parsed = Number(event.target.value);
            onChange(Number.isFinite(parsed) ? parsed : 0);
          }}
          type="number"
          value={value}
        />
      </label>
    );
  }

  if (typeof value === "string") {
    const enumOptions =
      fileKey !== "layout"
        ? undefined
        : fieldName === "source" && value === "training"
          ? // Only a gallery shows the trainings, and it shows nothing else
            [value]
          : LAYOUT_ENUM_OPTIONS[fieldName];
    const isImage = isImageField(fieldName);
    const nullable =
      (fileKey === "members" && fieldName === "slug") ||
      (isImage &&
        (fileKey === "home" || fileKey === "members") &&
        fieldName !== "poster" &&
        !(
          fileKey === "home" &&
          fieldName === "image" &&
          path === "home.hero.image"
        ));

    return (
      <div className={styles.fieldRow}>
        <span className={styles.fieldLabel}>{label}</span>
        {enumOptions ? (
          <select
            aria-label={label}
            className={styles.select}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            value={value}
          >
            {value ? null : <option value="">{text.chooseOption}</option>}
            {enumOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        ) : (
          <input
            aria-label={label}
            className={styles.input}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value)}
            type="text"
            value={value}
          />
        )}
        {isImage ? (
          <>
            <span className={styles.fieldHint}>{text.imageKeyHint}</span>
            <ImageUpload
              disabled={disabled}
              onUploaded={onChange}
              onUploading={onUploading}
              text={text}
              value={value}
            />
          </>
        ) : null}
        {nullable && !disabled ? (
          <div>
            <button
              className={styles.miniButton}
              onClick={() => onChange(null)}
              type="button"
            >
              {text.useNull}
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  if (Array.isArray(value)) {
    // layout.json refers to a menu label by its position, so these labels keep their order.
    const fixedOrder = path === "home.menu";
    while (keysRef.current.length < value.length) {
      keysRef.current.push(`${path}-${++nextIdRef.current}`);
    }
    if (keysRef.current.length > value.length) {
      keysRef.current = keysRef.current.slice(0, value.length);
    }

    const moveItem = (from: number, to: number) => {
      if (to < 0 || to >= value.length || from === to) return;
      const next = [...value];
      const [moved] = next.splice(from, 1);
      if (moved !== undefined) next.splice(to, 0, moved);
      const nextKeys = [...keysRef.current];
      const [movedKey] = nextKeys.splice(from, 1);
      if (movedKey !== undefined) nextKeys.splice(to, 0, movedKey);
      keysRef.current = nextKeys;
      onChange(next);
    };

    const addItem = () => {
      const sample = value[0] ?? "";
      keysRef.current = [...keysRef.current, `${path}-${++nextIdRef.current}`];
      onChange([...value, cloneBlankItem(sample)]);
    };

    const removeItem = (index: number) => {
      if (value.length <= 1) return;
      keysRef.current = keysRef.current.filter(
        (_, keyIndex) => keyIndex !== index,
      );
      onChange(value.filter((_, itemIndex) => itemIndex !== index));
    };

    return (
      <div className={styles.sectionCard}>
        <div className={styles.sectionHeader}>
          <div>
            <h4 className={styles.sectionTitle}>{label}</h4>
            {fixedOrder ? null : (
              <span className={styles.arrayHint}>{text.dragHint}</span>
            )}
          </div>
          {!disabled ? (
            <button
              className={styles.miniButton}
              onClick={addItem}
              type="button"
            >
              {text.addItem}
            </button>
          ) : null}
        </div>
        <div className={styles.arrayList}>
          {value.map((item, index) => {
            const itemKey = keysRef.current[index] ?? `${path}-${index}`;
            return (
              <fieldset
                className={styles.arrayItem}
                data-dragging={dragIndex === index}
                key={itemKey}
                onDragOver={(event) => {
                  if (!disabled) event.preventDefault();
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  if (dragIndex !== null && !disabled) {
                    moveItem(dragIndex, index);
                  }
                  setDragIndex(null);
                }}
              >
                <div className={styles.arrayItemHeader}>
                  <span className={styles.arrayItemIndex}>
                    {label} #{index + 1}
                  </span>
                  {!disabled && !fixedOrder ? (
                    <div className={styles.arrayItemActions}>
                      <button
                        aria-label={`${label} #${index + 1}`}
                        className={styles.miniButton}
                        draggable
                        onDragEnd={() => setDragIndex(null)}
                        onDragStart={() => setDragIndex(index)}
                        type="button"
                      >
                        ::
                      </button>
                      <button
                        className={styles.miniButton}
                        disabled={index === 0}
                        onClick={() => moveItem(index, index - 1)}
                        type="button"
                      >
                        {text.moveUp}
                      </button>
                      <button
                        className={styles.miniButton}
                        disabled={index === value.length - 1}
                        onClick={() => moveItem(index, index + 1)}
                        type="button"
                      >
                        {text.moveDown}
                      </button>
                      <button
                        className={styles.miniButton}
                        disabled={value.length <= 1}
                        onClick={() => removeItem(index)}
                        type="button"
                      >
                        {text.removeItem}
                      </button>
                    </div>
                  ) : null}
                </div>
                <NodeEditor
                  disabled={disabled}
                  fieldName={fieldName}
                  fileKey={fileKey}
                  label={`${label} #${index + 1}`}
                  onChange={(nextItem) => {
                    const next = [...value];
                    next[index] = nextItem;
                    onChange(next);
                  }}
                  onUploading={onUploading}
                  path={`${path}[${index}]`}
                  text={text}
                  value={item}
                />
              </fieldset>
            );
          })}
        </div>
      </div>
    );
  }

  if (isRecord(value)) {
    return (
      <div className={styles.sectionCard}>
        <h4 className={styles.sectionTitle}>{label}</h4>
        <div className={styles.sectionList}>
          {Object.entries(value).map(([childKey, childValue]) => (
            <NodeEditor
              disabled={disabled}
              fieldName={childKey}
              fileKey={fileKey}
              key={`${path}.${childKey}`}
              label={formatFieldLabel(childKey, locale)}
              onChange={(nextChild) =>
                onChange(
                  fileKey === "layout" && childKey === "type"
                    ? layoutBlockOfType(value, nextChild)
                    : { ...value, [childKey]: nextChild },
                )
              }
              onUploading={onUploading}
              path={`${path}.${childKey}`}
              text={text}
              value={childValue}
            />
          ))}
        </div>
      </div>
    );
  }

  return null;
}

export function NexusContentEditor({ capabilities }: NexusContentEditorProps) {
  const locale = useLocale();
  const text = contentEditorText(locale);
  const [files, setFiles] = useState<ContentListEntry[]>([]);
  const [listState, setListState] = useState<"error" | "loading" | "ready">(
    "loading",
  );
  const [listError, setListError] = useState<string>();
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [fileState, setFileState] = useState<"error" | "loading" | "ready">(
    "loading",
  );
  const [fileError, setFileError] = useState<string>();
  const [version, setVersion] = useState(0);
  const [draftContent, setDraftContent] = useState<ContentJsonDocument | null>(
    null,
  );
  const [savedSnapshot, setSavedSnapshot] = useState<string>("");
  const [busyAction, setBusyAction] = useState<
    "discard" | "publish" | "save" | "upload" | null
  >(null);
  const [feedback, setFeedback] = useState<{
    message: string;
    tone: "danger" | "success";
  } | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [publishTitle, setPublishTitle] = useState("");
  const [publishedPrUrl, setPublishedPrUrl] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<
    | null
    | { type: "discard" }
    | { type: "reload" }
    | { type: "switch"; key: string }
  >(null);
  const listRequestRef = useRef(0);
  const fileRequestRef = useRef(0);

  const hasUnsavedChanges = useMemo(
    () =>
      draftContent !== null && JSON.stringify(draftContent) !== savedSnapshot,
    [draftContent, savedSnapshot],
  );
  useNexusWorkspaceUnsavedChanges({
    confirmLabel: text.unsavedConfirm,
    description: text.unsavedDescription,
    isDirty: hasUnsavedChanges,
    title: text.unsavedTitle,
  });

  const loadFile = useCallback(
    (key: string) => {
      const request = ++fileRequestRef.current;
      setFileState("loading");
      setFileError(undefined);
      setValidationErrors([]);
      // The previous file must not stay behind the loading state: Save would store it under this key.
      setDraftContent(null);
      setVersion(0);
      getContentFile(key)
        .then((loaded) => {
          if (request !== fileRequestRef.current) return;
          setDraftContent(loaded.content);
          setSavedSnapshot(JSON.stringify(loaded.content));
          setVersion(loaded.version);
          setFileState("ready");
        })
        .catch((error: unknown) => {
          if (request !== fileRequestRef.current) return;
          setFileError(apiErrorMessage(error, text.loadError, locale));
          setFileState("error");
        });
    },
    [locale, text.loadError],
  );

  const loadFiles = useCallback(
    (preferredKey?: string | null) => {
      const request = ++listRequestRef.current;
      setListState("loading");
      listContentFiles()
        .then((entries) => {
          if (request !== listRequestRef.current) return;
          setFiles(entries);
          setListError(undefined);
          setListState("ready");
          const chosen = preferredKey ?? entries[0]?.key ?? null;
          setActiveKey(chosen);
          if (chosen) loadFile(chosen);
        })
        .catch((error: unknown) => {
          if (request !== listRequestRef.current) return;
          setListError(apiErrorMessage(error, text.loadError, locale));
          setListState("error");
        });
    },
    [loadFile, locale, text.loadError],
  );

  const startLoad = useCallback(() => {
    loadFiles();
  }, [loadFiles]);

  useLoadEffect(startLoad);

  const activeEntry = files.find((entry) => entry.key === activeKey);
  const anyDraftSaved = files.some((entry) => entry.draft !== null);
  const labelFor = (key: string) =>
    text.fileLabels[key as keyof typeof text.fileLabels] ?? key;

  async function saveDraft() {
    if (!activeKey || !draftContent || !capabilities.canEdit) return;
    const errors = validateContentDocument(activeKey, draftContent, text);
    setValidationErrors(errors);
    if (errors.length > 0) return;

    setBusyAction("save");
    setFeedback(null);
    try {
      const saved = await saveContentDraft(activeKey, draftContent, version);
      setVersion(saved.version);
      setSavedSnapshot(JSON.stringify(draftContent));
      setFeedback({
        message: fill(text.saveSuccess, { version: saved.version }),
        tone: "success",
      });
      loadFiles(activeKey);
    } catch (error) {
      setFeedback({
        message: apiErrorMessage(error, text.saveError, locale),
        tone: "danger",
      });
    } finally {
      setBusyAction(null);
    }
  }

  async function performDiscardDraft() {
    if (!activeKey || !capabilities.canEdit || version === 0) return;
    setBusyAction("discard");
    setFeedback(null);
    try {
      await discardContentDraft(activeKey);
      setFeedback({ message: text.discardSuccess, tone: "success" });
      loadFiles(activeKey);
    } catch (error) {
      setFeedback({
        message: apiErrorMessage(error, text.discardError, locale),
        tone: "danger",
      });
    } finally {
      setBusyAction(null);
    }
  }

  function discardDraft() {
    if (!activeKey || !capabilities.canEdit || version === 0) return;
    setPendingAction({ type: "discard" });
  }

  function selectContentFile(nextKey: string) {
    if (nextKey === activeKey) return;
    if (hasUnsavedChanges) {
      setPendingAction({ key: nextKey, type: "switch" });
      return;
    }
    setActiveKey(nextKey);
    setFeedback(null);
    loadFile(nextKey);
  }

  function reloadActiveFile() {
    if (!activeKey) return;
    if (hasUnsavedChanges) {
      setPendingAction({ type: "reload" });
      return;
    }
    setFeedback(null);
    loadFile(activeKey);
  }

  async function publishDrafts() {
    if (!capabilities.canPublish || !publishTitle.trim()) return;
    setBusyAction("publish");
    setFeedback(null);
    setPublishedPrUrl(null);
    try {
      const result = await publishContentDrafts(publishTitle.trim());
      setPublishTitle("");
      setPublishedPrUrl(result.pullRequestUrl);
      loadFiles(activeKey);
    } catch (error) {
      setFeedback({
        message: apiErrorMessage(error, text.publishError, locale),
        tone: "danger",
      });
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <NexusWorkspacePage
      description={text.description}
      descriptionId="content-editor-description"
      title={text.title}
      titleId="content-editor-title"
    >
      {!capabilities.canEdit ? (
        <NexusWorkspaceNotice tone="info">
          {text.readOnlyNotice}
        </NexusWorkspaceNotice>
      ) : null}

      {listState === "loading" ? (
        <NexusWorkspaceState
          description={text.loadingList}
          eyebrow={text.loadingEyebrow}
          title={text.filesCardTitle}
        />
      ) : listState === "error" ? (
        <NexusWorkspaceLoadError
          description={listError ?? text.loadError}
          locale={locale}
          onRetry={() => loadFiles(activeKey)}
          title={text.filesCardTitle}
        />
      ) : (
        <div className={styles.layout}>
          <div className={styles.rail}>
            <NexusWorkspaceCard title={text.filesCardTitle}>
              <div className={styles.fileList}>
                {files.map((entry) => (
                  <button
                    className={styles.fileButton}
                    data-active={entry.key === activeKey}
                    disabled={busyAction !== null}
                    key={entry.key}
                    onClick={() => selectContentFile(entry.key)}
                    type="button"
                  >
                    <span className={styles.fileTitle}>
                      <strong>{labelFor(entry.key)}</strong>
                      <span className={styles.filePath}>{entry.path}</span>
                    </span>
                    <span
                      className={
                        entry.draft ? styles.badgeDraft : styles.badgePublished
                      }
                    >
                      {entry.draft
                        ? fill(text.draftBadge, {
                            version: entry.draft.version,
                          })
                        : text.publishedBadge}
                    </span>
                  </button>
                ))}
              </div>
            </NexusWorkspaceCard>

            {capabilities.canPublish ? (
              <NexusWorkspaceCard title={text.publishCardTitle}>
                <div className={styles.publishBox}>
                  {anyDraftSaved ? (
                    <>
                      <label className={styles.fieldRow}>
                        <span className={styles.fieldLabel}>
                          {text.publishTitleLabel}
                        </span>
                        <input
                          className={styles.input}
                          onChange={(event) =>
                            setPublishTitle(event.target.value)
                          }
                          placeholder={text.publishTitlePlaceholder}
                          type="text"
                          value={publishTitle}
                        />
                      </label>
                      <NexusWorkspaceButton
                        disabled={
                          busyAction !== null ||
                          publishTitle.trim().length === 0 ||
                          hasUnsavedChanges
                        }
                        onClick={() => void publishDrafts()}
                        tone="primary"
                        type="button"
                      >
                        {busyAction === "publish"
                          ? text.publishing
                          : text.publishAction}
                      </NexusWorkspaceButton>
                    </>
                  ) : (
                    <span className={styles.fieldHint}>
                      {text.noDraftsToPublish}
                    </span>
                  )}

                  {publishedPrUrl ? (
                    <NexusWorkspaceNotice tone="success">
                      {text.publishPrCreated}{" "}
                      <a
                        className={styles.prLink}
                        href={publishedPrUrl}
                        rel="noreferrer"
                        target="_blank"
                      >
                        {text.openPrLink}
                      </a>
                    </NexusWorkspaceNotice>
                  ) : null}
                </div>
              </NexusWorkspaceCard>
            ) : null}
          </div>

          <div className={styles.editor}>
            <NexusWorkspaceCard
              actions={
                <div className={styles.editorToolbar}>
                  {hasUnsavedChanges ? (
                    <span className={styles.badgeDraft}>
                      {text.unsavedBadge}
                    </span>
                  ) : null}
                  {activeKey ? (
                    <NexusWorkspaceButton
                      disabled={busyAction !== null}
                      onClick={reloadActiveFile}
                      type="button"
                    >
                      {text.reloadFile}
                    </NexusWorkspaceButton>
                  ) : null}
                  {capabilities.canEdit && version > 0 ? (
                    <NexusWorkspaceButton
                      disabled={busyAction !== null}
                      onClick={discardDraft}
                      tone="danger"
                      type="button"
                    >
                      {busyAction === "discard"
                        ? text.discarding
                        : text.discardDraft}
                    </NexusWorkspaceButton>
                  ) : null}
                  {capabilities.canEdit ? (
                    <NexusWorkspaceButton
                      disabled={busyAction !== null || !draftContent}
                      onClick={() => void saveDraft()}
                      tone="primary"
                      type="button"
                    >
                      {busyAction === "save" ? text.saving : text.saveDraft}
                    </NexusWorkspaceButton>
                  ) : null}
                </div>
              }
              description={activeEntry?.path}
              title={activeKey ? labelFor(activeKey) : undefined}
            >
              <div className={styles.sectionList}>
                {feedback ? (
                  <NexusWorkspaceNotice tone={feedback.tone}>
                    {feedback.message}
                  </NexusWorkspaceNotice>
                ) : null}

                {validationErrors.length > 0 ? (
                  <NexusWorkspaceNotice tone="danger">
                    {text.validationErrorPrefix}
                    <ul className={styles.errorList}>
                      {validationErrors.map((err) => (
                        <li key={err}>{err}</li>
                      ))}
                    </ul>
                  </NexusWorkspaceNotice>
                ) : null}

                {fileState === "loading" ? (
                  <NexusWorkspaceState
                    description={text.loadingFile}
                    eyebrow={text.loadingEyebrow}
                    framed={false}
                    title={activeKey ? labelFor(activeKey) : text.title}
                  />
                ) : fileState === "error" ? (
                  <NexusWorkspaceLoadError
                    description={fileError ?? text.loadError}
                    locale={locale}
                    onRetry={() => {
                      if (activeKey) loadFile(activeKey);
                    }}
                    title={activeKey ? labelFor(activeKey) : text.title}
                  />
                ) : activeKey && draftContent ? (
                  <NodeEditor
                    disabled={!capabilities.canEdit || busyAction !== null}
                    fileKey={activeKey}
                    label={labelFor(activeKey)}
                    onChange={(next) =>
                      setDraftContent(next as ContentJsonDocument)
                    }
                    onUploading={(uploading) =>
                      setBusyAction(uploading ? "upload" : null)
                    }
                    path={activeKey}
                    text={text}
                    value={draftContent}
                  />
                ) : null}
              </div>
            </NexusWorkspaceCard>
          </div>
        </div>
      )}

      {pendingAction ? (
        <NexusWorkspaceConfirmDialog
          cancelLabel={pageText(locale).common.continueEditing}
          confirmLabel={
            pendingAction.type === "discard"
              ? text.discardDraft
              : text.unsavedConfirm
          }
          description={
            pendingAction.type === "discard" && activeKey
              ? fill(text.discardConfirm, { key: labelFor(activeKey) })
              : text.unsavedDescription
          }
          onCancel={() => setPendingAction(null)}
          onConfirm={() => {
            const action = pendingAction;
            setPendingAction(null);
            if (action.type === "discard") {
              void performDiscardDraft();
              return;
            }
            if (action.type === "switch") {
              setActiveKey(action.key);
              setFeedback(null);
              loadFile(action.key);
              return;
            }
            if (activeKey) {
              setFeedback(null);
              loadFile(activeKey);
            }
          }}
          title={
            pendingAction.type === "discard"
              ? text.discardDraft
              : text.unsavedTitle
          }
          tone={pendingAction.type === "discard" ? "danger" : "warning"}
        />
      ) : null}
    </NexusWorkspacePage>
  );
}
