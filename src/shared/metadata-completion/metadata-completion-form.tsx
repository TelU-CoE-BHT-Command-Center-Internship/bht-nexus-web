"use client";

import Link from "next/link";
import { type FormEvent, useMemo, useState } from "react";
import { NexusWorkspaceNotice } from "@/components/workspace/workspace-elements";
import { displayRecordId } from "@/components/workspace/workspace-format";
import { fill } from "@/i18n/fill";
import { workspaceHref } from "@/i18n/nexus-routes";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorMessage } from "@/lib/api-client";
import styles from "@/shared/metadata-completion/metadata-completion-form.module.css";
import {
  createEmptyMetadataCompletionResolution,
  type MetadataCompletionFieldKey,
  type MetadataCompletionProposal,
  type MetadataCompletionResolution,
  type MetadataCompletionResolutions,
  metadataCompletionChoiceLabel,
  metadataCompletionFieldConfigs,
  metadataCompletionResolutionChoices,
  metadataCompletionResolutionSetErrors,
  metadataCompletionValueError,
  normalizeMetadataCompletionResolution,
} from "@/shared/metadata-completion/metadata-completion-model";
import {
  type MetadataCompletionText,
  metadataCompletionText,
} from "@/shared/metadata-completion/metadata-completion-text";
import {
  initialAuditRuntimeState,
  useOptionalNexusReviewSession,
} from "@/shared/review-session/review-session";

type NexusMetadataCompletionFormProps = {
  /** Section number in the drawer where this form is mounted. */
  sectionIndex: string;
  missingFields: readonly MetadataCompletionFieldKey[];
  /** Empty fields that may be filled in as well; one that stays empty is not sent. */
  optionalFields?: readonly MetadataCompletionFieldKey[];
  onClose: () => void;
  onSubmitProposal: (
    recordId: string,
    resolutions: MetadataCompletionResolutions,
    note: string,
  ) => Promise<void>;
  proposal?: MetadataCompletionProposal;
  recordId: string;
};

const noFields: readonly MetadataCompletionFieldKey[] = [];

function emptyResolutions(keys: readonly MetadataCompletionFieldKey[]) {
  return Object.fromEntries(
    keys.map((key) => [key, createEmptyMetadataCompletionResolution()]),
  ) as MetadataCompletionResolutions;
}

function getResolutionResult(
  text: MetadataCompletionText,
  resolution: MetadataCompletionResolution,
) {
  if (resolution.status === "provided") return resolution.value;
  if (resolution.status === "not-available") {
    return fill(text.memangTidakTersediaReason, { reason: resolution.reason });
  }
  return fill(text.tidakBerlakuReason, { reason: resolution.reason });
}

function getEffectiveResolutionResult(
  text: MetadataCompletionText,
  proposal: MetadataCompletionProposal,
  key: MetadataCompletionFieldKey,
  correctedResolutions?: MetadataCompletionResolutions,
) {
  const correctedResolution = correctedResolutions?.[key];
  if (correctedResolution)
    return getResolutionResult(text, correctedResolution);

  const resolution = proposal.resolutions[key];
  return resolution
    ? getResolutionResult(text, resolution)
    : text.belumTersedia;
}

function SuccessIcon() {
  return (
    <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
      <path d="m5 12.5 4.2 4L19 7" />
    </svg>
  );
}

export function NexusMetadataCompletionForm({
  sectionIndex,
  missingFields,
  onClose,
  onSubmitProposal,
  optionalFields = noFields,
  proposal,
  recordId,
}: NexusMetadataCompletionFormProps) {
  const locale = useLocale();
  const text = metadataCompletionText(locale);
  const fieldConfigs = metadataCompletionFieldConfigs(text);
  const reviewSession = useOptionalNexusReviewSession();
  const formFields = useMemo(
    () => [...missingFields, ...optionalFields],
    [missingFields, optionalFields],
  );
  const [resolutions, setResolutions] = useState<MetadataCompletionResolutions>(
    () => emptyResolutions(formFields),
  );
  const [sourceNote, setSourceNote] = useState("");
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string>();
  const fields = formFields.map((key) => fieldConfigs[key]);
  /** What is sent: every required field and the optional fields that are filled in. */
  const normalizedResolutions = useMemo(
    () =>
      Object.fromEntries(
        formFields.flatMap((key) => {
          const resolution = normalizeMetadataCompletionResolution(
            key,
            resolutions[key],
          );
          return optionalFields.includes(key) && !resolution.value
            ? []
            : [[key, resolution]];
        }),
      ) as MetadataCompletionResolutions,
    [formFields, optionalFields, resolutions],
  );
  /** Per-field errors, only for values that were actually filled. */
  const fieldErrors = Object.fromEntries(
    formFields.flatMap((key) => {
      const resolution = normalizedResolutions[key];

      if (!resolution || resolution.status !== "provided") return [];
      if (resolution.value.length === 0) return [];

      const error = metadataCompletionValueError(text, key, resolution.value);

      return error ? [[key, error] as const] : [];
    }),
  ) as Partial<Record<MetadataCompletionFieldKey, string>>;
  Object.assign(
    fieldErrors,
    metadataCompletionResolutionSetErrors(text, normalizedResolutions),
  );
  const allFieldsResolved = missingFields.every((key) => {
    const resolution = normalizedResolutions[key];

    if (!resolution) return false;
    if (resolution.status === "provided") {
      return (
        resolution.value.length > 0 &&
        metadataCompletionValueError(text, key, resolution.value) === null
      );
    }
    return resolution.reason.length >= 8;
  });
  const canPrepareSubmission =
    allFieldsResolved &&
    Object.keys(normalizedResolutions).length > 0 &&
    !Object.values(fieldErrors).some(Boolean) &&
    sourceNote.trim().length >= 8;
  const reviewRecord = proposal
    ? reviewSession?.records.find((record) => record.id === proposal.id)
    : undefined;
  const reviewState = reviewRecord
    ? (reviewSession?.runtimeByRecordId[reviewRecord.id] ??
      initialAuditRuntimeState(reviewRecord))
    : undefined;

  const updateResolution = (
    key: MetadataCompletionFieldKey,
    update: Partial<MetadataCompletionResolution>,
  ) => {
    setResolutions((currentResolutions) => ({
      ...currentResolutions,
      [key]: {
        ...(currentResolutions[key] ??
          createEmptyMetadataCompletionResolution()),
        ...update,
      },
    }));
    setShowConfirmation(false);
  };

  const prepareSubmission = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canPrepareSubmission) return;
    setShowConfirmation(true);
  };

  const confirmSubmission = async () => {
    if (!canPrepareSubmission || isSending) return;
    setIsSending(true);
    setSendError(undefined);
    try {
      await onSubmitProposal(
        recordId,
        normalizedResolutions,
        sourceNote.trim(),
      );
    } catch (error) {
      setSendError(
        apiErrorMessage(error, text.usulanPelengkapanBelumDapatDikirim, locale),
      );
    } finally {
      setIsSending(false);
    }
  };

  const beginReplacementProposal = () => {
    if (!reviewSession) return;
    setResolutions(emptyResolutions(formFields));
    setSourceNote("");
    setShowConfirmation(false);
    reviewSession.clearCompletionProposal(recordId);
  };

  if (proposal) {
    const proposalFieldKeys = Array.from(
      new Set([
        ...Object.keys(proposal.resolutions),
        ...Object.keys(reviewState?.correction?.resolutions ?? {}),
      ]),
    ) as MetadataCompletionFieldKey[];
    const resultStatus =
      reviewState?.status === "completed"
        ? text.reviewDone
        : reviewState?.status === "needs_fix"
          ? text.reviewNeedsFix
          : text.menungguTinjauan;
    const resultTitle =
      reviewState?.status === "completed"
        ? text.reviewDoneTitle
        : reviewState?.status === "needs_fix"
          ? text.reviewNeedsFixTitle
          : text.usulanPelengkapanMetadataSudahDikirim;
    const hasRemainingFields = missingFields.length > 0;
    const needsFollowUpProposal = Boolean(
      reviewState?.status === "completed" &&
        reviewState.decision?.kind !== "rejected" &&
        hasRemainingFields,
    );
    const resultDescription = needsFollowUpProposal
      ? fill(text.bidangPadaUsulanIniSudah, { length: missingFields.length })
      : reviewState?.status === "completed"
        ? text.keputusanPemeriksaSudahTercatatPada
        : reviewState?.status === "needs_fix"
          ? text.pemeriksaMemintaPerbaikanDataResmi
          : text.dataResmiBelumDitimpaStatus;
    const canCreateReplacement = Boolean(
      reviewSession &&
        reviewState?.status === "completed" &&
        (reviewState.decision?.kind === "rejected" || formFields.length > 0),
    );

    return (
      <section
        aria-labelledby="completion-proposal-result-title"
        className={styles.result}
      >
        <div className={styles.resultIcon}>
          <SuccessIcon />
        </div>
        <div className={styles.resultCopy}>
          <span className={styles.resultStatus}>{resultStatus}</span>
          <h3 id="completion-proposal-result-title">{resultTitle}</h3>
          <p>{resultDescription}</p>
          <dl>
            <div>
              <dt>{text.idUsulan}</dt>
              <dd>{displayRecordId(proposal.id)}</dd>
            </div>
            <div>
              <dt>{text.diajukanOleh}</dt>
              <dd>{proposal.submittedBy}</dd>
            </div>
            {proposalFieldKeys.map((key) => (
              <div key={key}>
                <dt>{text.fieldLabels[key]}</dt>
                <dd>
                  {getEffectiveResolutionResult(
                    text,
                    proposal,
                    key,
                    reviewState?.correction?.resolutions,
                  )}
                </dd>
              </div>
            ))}
            <div className={styles.resultNote}>
              <dt>{reviewState?.correction ? text.latestBasis : text.basis}</dt>
              <dd>{reviewState?.correction?.evidenceNote ?? proposal.note}</dd>
            </div>
            {reviewState?.decision ? (
              <div className={styles.resultNote}>
                <dt>{text.keputusanPemeriksa}</dt>
                <dd>
                  {reviewState.decision.label} · {reviewState.decision.note}
                </dd>
              </div>
            ) : null}
            {reviewState?.fixRequest ? (
              <div className={styles.resultNote}>
                <dt>{text.permintaanPerbaikan}</dt>
                <dd>{reviewState.fixRequest.reason}</dd>
              </div>
            ) : null}
          </dl>
          <p className={styles.resultFinish}>
            {reviewState?.status === "waiting" || !reviewState
              ? text.pekerjaanPengusulSelesaiUntukSaat
              : text.bukaRincianTinjauanUntukMelihat}
          </p>
          <div className={styles.resultActions}>
            {canCreateReplacement ? (
              <button onClick={beginReplacementProposal} type="button">
                {needsFollowUpProposal
                  ? text.followUpProposal
                  : text.newProposal}
              </button>
            ) : null}
            <Link
              href={`${workspaceHref(locale, "reviews")}?record=${proposal.id}`}
              prefetch={false}
            >
              {reviewState?.status === "waiting" || !reviewState
                ? text.bukaDiTinjauan
                : text.lihatStatusDiTinjauan}
            </Link>
            <button onClick={onClose} type="button">
              {text.tutupRincian}
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="completion-proposal-title"
      className={styles.section}
    >
      <header className={styles.heading}>
        <div>
          <span className={styles.headingIndex}>{sectionIndex}</span>
          <h3 id="completion-proposal-title">
            {text.ajukanPelengkapanMetadata}
          </h3>
        </div>
        {missingFields.length > 0 ? (
          <p>
            {missingFields.length} {text.bidangPerluDiselesaikan}
          </p>
        ) : null}
      </header>

      <div className={styles.explanation}>
        <strong>{text.perubahanTidakLangsungMenjadiData}</strong>
        <p>
          {text.isiNilaiBerdasarkanSumberYang}
          {optionalFields.length > 0 ? ` ${text.bidangOpsional}` : ""}
        </p>
      </div>

      <form className={styles.form} onSubmit={prepareSubmission}>
        <div className={styles.fieldGrid}>
          {fields.map((field) => {
            const fieldId = `${recordId}-${field.key}-completion`;
            const helpId = `${fieldId}-help`;
            const reasonId = `${fieldId}-reason`;
            const resolution =
              resolutions[field.key] ??
              createEmptyMetadataCompletionResolution();
            const fieldError = fieldErrors[field.key];
            const isOptional = optionalFields.includes(field.key);

            return (
              <fieldset className={styles.resolutionField} key={field.key}>
                <legend>
                  {text.fieldLabels[field.key]}{" "}
                  <em>{isOptional ? text.opsional : text.perluDiselesaikan}</em>
                </legend>

                {isOptional ? null : (
                  <div className={styles.resolutionOptions}>
                    {metadataCompletionResolutionChoices(text, field.key).map(
                      (option) => (
                        <label
                          data-selected={
                            resolution.status === option.status || undefined
                          }
                          key={option.status}
                        >
                          <input
                            checked={resolution.status === option.status}
                            name={`${fieldId}-status`}
                            onChange={() =>
                              updateResolution(field.key, {
                                reason: "",
                                status: option.status,
                                value: "",
                              })
                            }
                            type="radio"
                            value={option.status}
                          />
                          <span>
                            <strong>{option.label}</strong>
                            <small>{option.description}</small>
                          </span>
                        </label>
                      ),
                    )}
                  </div>
                )}

                {resolution.status === "provided" ? (
                  <label className={styles.valueField} htmlFor={fieldId}>
                    <span>{text.nilaiYangDiajukan}</span>
                    {field.type === "choice" ? (
                      <select
                        aria-describedby={helpId}
                        id={fieldId}
                        onChange={(event) =>
                          updateResolution(field.key, {
                            value: event.currentTarget.value,
                          })
                        }
                        required={!isOptional}
                        value={resolution.value}
                      >
                        <option value="">{field.placeholder}</option>
                        {field.choices?.map((choice) => (
                          <option key={choice} value={choice}>
                            {metadataCompletionChoiceLabel(text, choice)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        aria-describedby={
                          fieldError ? `${fieldId}-error` : helpId
                        }
                        aria-invalid={fieldError ? true : undefined}
                        autoComplete="off"
                        id={fieldId}
                        inputMode={field.inputMode}
                        maxLength={
                          field.maxLength ?? (field.type === "url" ? 500 : 300)
                        }
                        onChange={(event) =>
                          updateResolution(field.key, {
                            value: event.currentTarget.value,
                          })
                        }
                        placeholder={field.placeholder}
                        required={!isOptional}
                        type={field.type}
                        value={resolution.value}
                      />
                    )}
                    {fieldError ? (
                      <small
                        className={styles.fieldError}
                        id={`${fieldId}-error`}
                        role="alert"
                      >
                        {fieldError}
                      </small>
                    ) : (
                      <small id={helpId}>{field.help}</small>
                    )}
                  </label>
                ) : (
                  <label className={styles.valueField} htmlFor={reasonId}>
                    <span>{text.alasanPengecualian}</span>
                    <textarea
                      id={reasonId}
                      maxLength={320}
                      minLength={8}
                      onChange={(event) =>
                        updateResolution(field.key, {
                          reason: event.currentTarget.value,
                        })
                      }
                      placeholder={
                        resolution.status === "not-available"
                          ? text.jelaskanSumberYangSudahDiperiksa
                          : text.jelaskanMengapaBidangIniTidak
                      }
                      required
                      rows={3}
                      value={resolution.reason}
                    />
                    <small>{text.belumDitemukanBelumCukupUntuk}</small>
                  </label>
                )}
              </fieldset>
            );
          })}
        </div>

        <label className={styles.sourceField}>
          <span className={styles.fieldLabel}>
            {text.sumberAtauDasarPerubahan} <em>{text.wajib}</em>
          </span>
          <textarea
            maxLength={600}
            minLength={8}
            onChange={(event) => {
              setSourceNote(event.currentTarget.value);
              setShowConfirmation(false);
            }}
            placeholder={text.contohNilaiDiperiksaPadaDokumen}
            required
            rows={4}
            value={sourceNote}
          />
          <small>
            {fill(text.cantumkanTautanNamaDokumenAtau, {
              count: sourceNote.length,
              max: 600,
            })}
          </small>
        </label>

        {showConfirmation ? (
          <div aria-live="polite" className={styles.confirmation}>
            <div>
              <strong>{text.kirimUsulanPelengkapanMetadata}</strong>
              <p>{text.usulanAkanMenungguPemeriksaNilai}</p>
              {sendError ? (
                <NexusWorkspaceNotice tone="danger">
                  {sendError}
                </NexusWorkspaceNotice>
              ) : null}
            </div>
            <div>
              <button
                className={styles.secondaryButton}
                disabled={isSending}
                onClick={() => setShowConfirmation(false)}
                type="button"
              >
                {text.kembaliPeriksa}
              </button>
              <button
                className={styles.primaryButton}
                disabled={isSending}
                onClick={confirmSubmission}
                type="button"
              >
                {isSending ? text.mengirimUsulan : text.yaKirimUsulan}
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.submitRow}>
            <p>{text.semuaNilaiDanDasarPerubahan}</p>
            <button
              className={styles.primaryButton}
              disabled={!canPrepareSubmission}
              type="submit"
            >
              {text.periksaSebelumKirim}
            </button>
          </div>
        )}
      </form>
    </section>
  );
}
