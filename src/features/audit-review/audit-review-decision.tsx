"use client";

import {
  AUDIT_REVIEW_NOTE_MAX_LENGTH,
  AUDIT_REVIEW_REASON_MAX_LENGTH,
  AUDIT_REVIEW_REASON_MIN_LENGTH,
} from "@configs/limits";
import { useState } from "react";
import {
  NexusWorkspaceButton,
  NexusWorkspaceNotice,
} from "@/components/workspace/workspace-elements";
import { formatAuditTimestamp } from "@/components/workspace/workspace-format";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import {
  kmIndicator,
  type NexusKmIndicatorId,
  nexusKmIndicators,
} from "@/shared/content/nexus-km-indicators";
import {
  areMetadataCompletionResolutionsEqual,
  createEmptyMetadataCompletionResolution,
  isMetadataCompletionFieldKey,
  type MetadataCompletionResolutions,
  metadataCompletionChoiceLabel,
  metadataCompletionFieldConfigs,
  metadataCompletionResolutionChoices,
  metadataCompletionResolutionSetErrors,
  metadataCompletionValueError,
  normalizeMetadataCompletionResolution,
} from "@/shared/metadata-completion/metadata-completion-model";
import { metadataCompletionText } from "@/shared/metadata-completion/metadata-completion-text";
import {
  type NexusMonitoringSourceFamily,
  nexusEvaluations,
} from "@/shared/official-records/monitoring-evaluation";
import type {
  AuditDecisionKind,
  AuditKpiResolution,
  AuditMemberPersonBinding,
  AuditOfficialMatch,
  AuditPersonMapping,
  AuditReviewField,
} from "@/shared/review-session/audit-review-content";
import { manualDomainForReviewRecord } from "@/shared/review-session/manual-submission-comparison";
import {
  type ManualSubmissionValues,
  manualSubmissionDefinitions,
  manualSubtype,
  validateManualSubmissionFields,
} from "@/shared/review-session/manual-submission-model";
import { manualSubmissionText } from "@/shared/review-session/manual-submission-text";
import {
  memberPersonField,
  reviewPeople,
} from "@/shared/review-session/member-person-binding";
import { auditMatchingIsCurrent } from "@/shared/review-session/review-session";
import { AuditReviewSectionHeading } from "./audit-review-detail";
import drawerStyles from "./audit-review-drawer.module.css";
import {
  type AuditReviewDrawerProps,
  auditCurrentValue,
  auditDecisionConsequence,
  auditRecordLabel,
  type ReviewSectionIndexes,
} from "./audit-review-drawer-model";
import { auditReviewText } from "./audit-review-text";

const familyByManualDomain: Record<
  ReturnType<typeof manualDomainForReviewRecord>,
  NexusMonitoringSourceFamily
> = {
  academic: "academic",
  activity: "activities",
  contract: "contracts",
  "intellectual-property": "intellectual-property",
  publication: "publications",
};

/**
 * KM indicators a reviewer can choose for a candidate. A monitored indicator is only offered when
 * its achievement is built from the candidate's own data home; unmonitored ones can still be chosen
 * as classification.
 */
function kpiChoicesFor(family: NexusMonitoringSourceFamily) {
  const evaluatedIds = new Set(
    nexusEvaluations.map((evaluation) => evaluation.indicator.id),
  );
  const familyIds = new Set(
    nexusEvaluations
      .filter((evaluation) => evaluation.sourceFamily === family)
      .map((evaluation) => evaluation.indicator.id),
  );
  return {
    matching: nexusKmIndicators.filter((indicator) =>
      familyIds.has(indicator.id),
    ),
    unmonitored: nexusKmIndicators.filter(
      (indicator) => !evaluatedIds.has(indicator.id),
    ),
  };
}

type AuditReviewDecisionSectionProps = AuditReviewDrawerProps & {
  decisionIndex: ReviewSectionIndexes["decision"];
  selectedMatch?: AuditOfficialMatch;
};

const INCOMPLETE_CANDIDATE_REASON_PATTERN =
  /^Data kandidat belum lengkap untuk menjadi rekam resmi(?:\s*\(([^)]+)\))?\.(?:\s*Koreksi kandidat atau minta perbaikan sebelum menyetujui\.?)?$/;

function localizePromotionBlockedReason(
  reason: string,
  form: ReturnType<typeof auditReviewText>["decision"]["decideForm"],
) {
  const matched = INCOMPLETE_CANDIDATE_REASON_PATTERN.exec(reason.trim());
  if (!matched) return reason;
  const rawFields = matched[1];
  if (!rawFields) return form.promotionBlockedIncomplete;
  const fieldLabels = form.promotionBlockedFieldLabels as Record<
    string,
    string
  >;
  const translated = rawFields
    .split(",")
    .map((field) => field.trim())
    .filter(Boolean)
    .map((field) => fieldLabels[field] ?? field)
    .join(", ");
  return translated
    ? fill(form.promotionBlockedIncompleteWithFields, { fields: translated })
    : form.promotionBlockedIncomplete;
}

const newOfficialPersonValue = "__new_person__";

export function AuditReviewDecisionSection({
  capabilities: grantedCapabilities,
  decisionIndex,
  matching,
  onClose,
  onDecide,
  onResubmit,
  record,
  selectedMatch,
  state,
}: AuditReviewDecisionSectionProps) {
  const locale = useLocale();
  const intl = INTL_LOCALE[locale];
  const text = auditReviewText(locale);
  const copy = text.decision;
  const form = copy.decideForm;
  const mcText = metadataCompletionText(locale);
  const msText = manualSubmissionText(locale);

  /*
   * An incomplete candidate cannot be accepted; the server rejects approval, so the accept option
   * is locked from the start.
   */
  const capabilities = record.promotionBlockedReason
    ? { ...grantedCapabilities, canApprove: false }
    : grantedCapabilities;
  const exactIdentifier = state.matches.some(
    (match) => match.verdict === "same_identifier",
  );
  const matchingIsPending =
    matching !== undefined && matching.state !== "ready";
  const matchingIsStale = matchingIsPending || !auditMatchingIsCurrent(state);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string>();
  const [actionNotice, setActionNotice] = useState<string>();
  const [decisionChoice, setDecisionChoice] =
    useState<AuditDecisionKind | null>(null);
  const [note, setNote] = useState("");
  const [selectedFieldIds, setSelectedFieldIds] = useState<string[]>([]);
  const [showConfirmation, setShowConfirmation] = useState(false);
  const [evidenceNote, setEvidenceNote] = useState("");
  const [kpiResolutionStatus, setKpiResolutionStatus] = useState<
    AuditKpiResolution["status"] | ""
  >("");
  const [selectedKpiIds, setSelectedKpiIds] = useState<NexusKmIndicatorId[]>(
    [],
  );
  const personField = memberPersonField(record.fields);
  const personOptions = personField
    ? reviewPeople(
        personField.id,
        auditCurrentValue(record, state, personField.id),
      )
    : [];
  const [selectedMemberPersonId, setSelectedMemberPersonId] = useState(() =>
    record.memberPersonBinding &&
    personOptions.some(
      (person) =>
        person.id === record.memberPersonBinding?.personId &&
        person.name === record.memberPersonBinding.personName,
    )
      ? record.memberPersonBinding.personId
      : "",
  );
  const [selectedTargetPersonId, setSelectedTargetPersonId] = useState("");
  const [personMappingSelections, setPersonMappingSelections] = useState<
    Record<string, string>
  >({});
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      record.fields.map((item) => [
        item.id,
        auditCurrentValue(record, state, item.id),
      ]),
    ),
  );
  const [resolutionDraft, setResolutionDraft] =
    useState<MetadataCompletionResolutions>(() => ({
      ...record.completionResolutions,
      ...state.correction?.resolutions,
    }));
  const allRequestedCorrectionFields = record.fields.filter((item) =>
    state.fixRequest?.fieldIds.includes(item.id),
  );
  const originalSubtype = record.manualSubmission
    ? manualSubtype(
        msText,
        record.manualSubmission.domain,
        record.manualSubmission.recordType,
      )
    : undefined;
  const selectedSubtype = record.manualSubmission
    ? manualSubtype(
        msText,
        record.manualSubmission.domain,
        draft.record_type ?? record.manualSubmission.recordType,
      )
    : undefined;
  const subtypeChanged = Boolean(
    selectedSubtype && selectedSubtype.id !== originalSubtype?.id,
  );
  const selectedSubtypeFields = new Map(
    (selectedSubtype?.fields ?? []).map((field) => [field.key, field]),
  );
  const selectedTitleLabel = record.manualSubmission
    ? (selectedSubtype?.titleFieldLabel ??
      manualSubmissionDefinitions(msText)[record.manualSubmission.domain]
        .titleFieldLabel)
    : undefined;
  const selectedTitleVisible = Boolean(
    selectedSubtype &&
      (selectedSubtype.titleRequired !== false ||
        selectedSubtype.titleOptional),
  );
  const requestedCorrectionFields = allRequestedCorrectionFields.filter(
    (item) => {
      if (!subtypeChanged) return true;
      if (item.id === "title") {
        return selectedTitleVisible && item.label === selectedTitleLabel;
      }

      const originalField = originalSubtype?.fields.find(
        (field) => field.key === item.id,
      );
      if (!originalField) return true;
      const nextField = selectedSubtypeFields.get(item.id);
      return Boolean(
        nextField &&
          nextField.label === item.label &&
          nextField.type === item.input?.type,
      );
    },
  );
  const dynamicSubtypeFields: AuditReviewField[] = [];
  if (
    record.manualSubmission &&
    state.fixRequest?.fieldIds.includes("record_type") &&
    selectedSubtype &&
    subtypeChanged
  ) {
    const definition =
      manualSubmissionDefinitions(msText)[record.manualSubmission.domain];
    const currentFields = new Map(record.fields.map((item) => [item.id, item]));
    const existingTitle = currentFields.get("title");
    if (
      selectedTitleVisible &&
      (!existingTitle || existingTitle.label !== selectedTitleLabel)
    ) {
      dynamicSubtypeFields.push({
        id: "title",
        input: {
          required:
            selectedSubtype.titleRequired !== false &&
            !selectedSubtype.titleOptional,
          type: "text",
        },
        label: selectedTitleLabel ?? definition.titleFieldLabel,
        rawValue: "",
        value: "",
      });
    }
    for (const field of selectedSubtype.fields) {
      const existing = currentFields.get(field.key);
      const compatible =
        existing?.label === field.label && existing.input?.type === field.type;
      if (compatible) continue;
      dynamicSubtypeFields.push({
        id: field.key,
        input: {
          choices: field.choices ? [...field.choices] : undefined,
          min: field.min,
          required: field.required,
          type: field.type,
        },
        label: field.label,
        rawValue: "",
        value: "",
      });
    }
  }
  const correctionFields = [
    ...requestedCorrectionFields,
    ...dynamicSubtypeFields.filter(
      (dynamic) =>
        !requestedCorrectionFields.some((item) => item.id === dynamic.id),
    ),
  ];
  const isCompletionCorrection = record.candidateKind === "metadata_completion";
  const normalizedCorrectionResolutions = Object.fromEntries(
    correctionFields.flatMap((item) =>
      isMetadataCompletionFieldKey(item.id)
        ? [
            [
              item.id,
              normalizeMetadataCompletionResolution(
                item.id,
                resolutionDraft[item.id],
              ),
            ],
          ]
        : [],
    ),
  ) as MetadataCompletionResolutions;
  const effectiveCorrectionResolutions: MetadataCompletionResolutions = {
    ...record.completionResolutions,
    ...state.correction?.resolutions,
    ...normalizedCorrectionResolutions,
  };
  const correctionChanged = correctionFields.some((item) => {
    if (isCompletionCorrection && isMetadataCompletionFieldKey(item.id)) {
      const previousResolution = normalizeMetadataCompletionResolution(
        item.id,
        state.correction?.resolutions?.[item.id] ??
          record.completionResolutions?.[item.id],
      );
      const nextResolution = normalizeMetadataCompletionResolution(
        item.id,
        resolutionDraft[item.id],
      );
      return !areMetadataCompletionResolutionsEqual(
        previousResolution,
        nextResolution,
      );
    }

    return draft[item.id]?.trim() !== auditCurrentValue(record, state, item.id);
  });
  const correctionErrors = Object.fromEntries(
    correctionFields.flatMap((item) => {
      if (!isMetadataCompletionFieldKey(item.id)) {
        return [];
      }

      const resolution = isCompletionCorrection
        ? normalizedCorrectionResolutions[item.id]
        : undefined;
      const value = resolution?.value ?? draft[item.id]?.trim() ?? "";
      if (resolution && resolution.status !== "provided") return [];
      if (value.length === 0) return [];

      const error = metadataCompletionValueError(mcText, item.id, value);
      return error ? [[item.id, error] as const] : [];
    }),
  ) as Record<string, string>;
  for (const item of correctionFields) {
    if (!item.input || isCompletionCorrection) continue;
    const value = draft[item.id]?.trim() ?? "";
    if (!value) continue;
    if (
      item.input.type === "select" &&
      !item.input.choices?.some((choice) => choice.value === value)
    ) {
      correctionErrors[item.id] = fill(
        copy.correctionForm.errors.unknownOption,
        {
          label: item.label,
        },
      );
    } else if (item.input.type === "number") {
      const number = Number(value);
      if (!Number.isFinite(number)) {
        correctionErrors[item.id] = fill(
          copy.correctionForm.errors.mustBeNumber,
          { label: item.label },
        );
      } else if (
        item.input.min !== undefined &&
        number < Number(item.input.min)
      ) {
        correctionErrors[item.id] = fill(copy.correctionForm.errors.minValue, {
          label: item.label,
          min: item.input.min,
        });
      }
    } else if (
      item.input.type === "date" &&
      !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
      correctionErrors[item.id] = fill(copy.correctionForm.errors.invalidDate, {
        label: item.label.toLowerCase(),
      });
    } else if (item.input.type === "url") {
      try {
        if (new URL(value).protocol !== "https:") {
          correctionErrors[item.id] = copy.correctionForm.errors.invalidUrl;
        }
      } catch {
        correctionErrors[item.id] = copy.correctionForm.errors.invalidUrl;
      }
    }
  }
  let manualCorrectionIsValid = true;
  if (record.manualSubmission && !isCompletionCorrection) {
    const manualValues = {
      ...record.manualSubmission.values,
      ...draft,
      note: draft.submitter_note ?? record.manualSubmission.values.note ?? "",
      recordType: draft.record_type ?? record.manualSubmission.recordType,
    } as ManualSubmissionValues;
    const manualErrors = validateManualSubmissionFields(
      msText,
      record.manualSubmission.domain,
      manualValues,
      "all",
    );
    manualCorrectionIsValid = Object.keys(manualErrors).length === 0;
    for (const item of correctionFields) {
      if (manualErrors[item.id]) {
        correctionErrors[item.id] = manualErrors[item.id];
      }
    }
    if (
      correctionFields.some((item) => item.id === "startDate") &&
      manualErrors.endDate
    ) {
      correctionErrors.startDate = copy.correctionForm.errors.startAfterEnd;
    }
    const hiddenError = Object.keys(manualErrors).find(
      (fieldId) => !correctionFields.some((item) => item.id === fieldId),
    );
    if (
      hiddenError &&
      correctionFields.some((item) => item.id === "record_type")
    ) {
      correctionErrors.record_type =
        copy.correctionForm.errors.incompleteNewType;
    }
  }
  if (isCompletionCorrection) {
    const relationalErrors = metadataCompletionResolutionSetErrors(
      mcText,
      effectiveCorrectionResolutions,
    );
    const correctsContractEnd = correctionFields.some(
      (item) => item.id === "contractEnd",
    );
    const correctsContractStart = correctionFields.some(
      (item) => item.id === "contractStart",
    );

    if (relationalErrors.contractEnd && correctsContractEnd) {
      correctionErrors.contractEnd = relationalErrors.contractEnd;
    } else if (relationalErrors.contractEnd && correctsContractStart) {
      correctionErrors.contractStart = copy.correctionForm.errors.startAfterEnd;
    }
  }
  const correctionComplete =
    manualCorrectionIsValid &&
    correctionFields.every((item) => {
      if (isCompletionCorrection && isMetadataCompletionFieldKey(item.id)) {
        const resolution = normalizedCorrectionResolutions[item.id];
        if (!resolution || correctionErrors[item.id]) return false;
        return resolution.status === "provided"
          ? resolution.value.length > 0
          : resolution.reason.length >= AUDIT_REVIEW_REASON_MIN_LENGTH;
      }

      return (
        (item.input?.required === false || draft[item.id]?.trim().length > 0) &&
        !correctionErrors[item.id]
      );
    });
  const consequence = auditDecisionConsequence(
    decisionChoice,
    text.drawer.consequences,
    selectedMatch,
  );
  const correctionSelectionReady =
    decisionChoice !== "changes_requested" || selectedFieldIds.length > 0;
  const targetSelectionReady =
    !decisionChoice ||
    !["approved_completion", "approved_update", "merged"].includes(
      decisionChoice,
    ) ||
    Boolean(selectedMatch);
  const selectedActionAllowed =
    decisionChoice === "changes_requested"
      ? capabilities.canRequestChanges
      : decisionChoice === "rejected"
        ? capabilities.canReject
        : capabilities.canApprove;
  const resolvesKpi = record.candidateKind !== "metadata_completion";
  const approvalChoice = Boolean(
    decisionChoice &&
      ["approved_new", "approved_update", "merged"].includes(decisionChoice),
  );
  const memberPersonBindingRequired = Boolean(
    approvalChoice && record.memberId && personField,
  );
  const selectedMemberPerson = personOptions.find(
    (person) => person.id === selectedMemberPersonId,
  );
  const resolvedMemberPersonBinding: AuditMemberPersonBinding | undefined =
    memberPersonBindingRequired &&
    record.memberId &&
    personField &&
    selectedMemberPerson
      ? {
          fieldId: personField.id,
          memberId: record.memberId,
          memberName:
            record.memberPersonBinding?.memberName ?? record.primaryPerson,
          personId: selectedMemberPerson.id,
          personName: selectedMemberPerson.name,
          sourcePersonId: record.memberPersonBinding?.sourcePersonId,
        }
      : undefined;
  const targetPeople = (selectedMatch?.people ?? []).filter(
    (person) => person.fieldId === personField?.id,
  );
  const compatibleMemberTargets = targetPeople.filter(
    (person) => !person.memberId || person.memberId === record.memberId,
  );
  const existingBoundTarget = compatibleMemberTargets.find(
    (person) => person.memberId === record.memberId,
  );
  const selectedTargetPerson = compatibleMemberTargets.find(
    (person) => person.id === selectedTargetPersonId,
  );
  const effectiveTargetPersonId =
    selectedTargetPerson?.id ?? existingBoundTarget?.id;
  const updatePersonMappingRequired = Boolean(
    decisionChoice === "approved_update" && personField && selectedMatch,
  );
  const personMappingChoices = Object.fromEntries(
    personOptions.map((person) => {
      const automaticallyBoundTarget =
        person.id === selectedMemberPersonId
          ? existingBoundTarget?.id
          : undefined;
      return [
        person.id,
        personMappingSelections[person.id] ?? automaticallyBoundTarget ?? "",
      ];
    }),
  );
  const selectedOfficialPersonIds = Object.values(personMappingChoices).filter(
    (value) => value && value !== newOfficialPersonValue,
  );
  const personMappingsUnique =
    new Set(selectedOfficialPersonIds).size ===
    selectedOfficialPersonIds.length;
  const personMappingsReady =
    !updatePersonMappingRequired ||
    (personOptions.length > 0 &&
      personOptions.every((person) =>
        Boolean(personMappingChoices[person.id]),
      ) &&
      personMappingsUnique);
  const resolvedPersonMappings: AuditPersonMapping[] =
    updatePersonMappingRequired && personField
      ? personOptions.map((person) => {
          const targetPersonId = personMappingChoices[person.id];
          return {
            candidatePersonId: person.id,
            fieldId: personField.id,
            resolution:
              targetPersonId === newOfficialPersonValue ? "new" : "existing",
            targetPersonId:
              targetPersonId === newOfficialPersonValue
                ? undefined
                : targetPersonId,
          };
        })
      : [];
  const memberPersonBindingReady =
    !memberPersonBindingRequired || Boolean(resolvedMemberPersonBinding);
  const targetPersonBindingReady =
    decisionChoice !== "merged" ||
    !memberPersonBindingRequired ||
    Boolean(effectiveTargetPersonId);
  const kpiFamily = familyByManualDomain[manualDomainForReviewRecord(record)];
  const kpiFamilyLabel = form.sourceFamilyLabels[kpiFamily];
  const kpiChoices = kpiChoicesFor(kpiFamily);
  const kpiResolutionReady =
    !resolvesKpi ||
    !approvalChoice ||
    kpiResolutionStatus === "removed" ||
    kpiResolutionStatus === "undetermined" ||
    (kpiResolutionStatus === "confirmed" && record.kpiLinks.length > 0) ||
    (kpiResolutionStatus === "changed" && selectedKpiIds.length > 0);
  const kpiResolution: AuditKpiResolution | undefined = resolvesKpi
    ? {
        indicatorIds:
          kpiResolutionStatus === "confirmed"
            ? record.kpiLinks.map((link) => link.indicator.id)
            : kpiResolutionStatus === "changed"
              ? selectedKpiIds
              : [],
        status: kpiResolutionStatus || "undetermined",
      }
    : undefined;
  const decisionReady = Boolean(
    decisionChoice &&
      selectedActionAllowed &&
      note.trim().length > 0 &&
      correctionSelectionReady &&
      targetSelectionReady &&
      memberPersonBindingReady &&
      targetPersonBindingReady &&
      personMappingsReady &&
      kpiResolutionReady &&
      !(
        matchingIsStale &&
        ["approved_new", "approved_update", "merged"].includes(decisionChoice)
      ),
  );

  const selectDecision = (choice: AuditDecisionKind) => {
    setDecisionChoice(choice);
    setShowConfirmation(false);
    setActionError(undefined);
  };

  const toggleField = (fieldId: string) => {
    setSelectedFieldIds((current) =>
      current.includes(fieldId)
        ? current.filter((item) => item !== fieldId)
        : [...current, fieldId],
    );
    setShowConfirmation(false);
  };

  const confirmDecision = async () => {
    if (!decisionChoice || !decisionReady || isSubmitting) return;
    setIsSubmitting(true);
    setActionError(undefined);
    const error = await onDecide(
      decisionChoice,
      note.trim(),
      decisionChoice === "changes_requested" ? selectedFieldIds : [],
      [
        "approved_completion",
        "approved_update",
        "changes_requested",
        "merged",
      ].includes(decisionChoice)
        ? selectedMatch?.id
        : undefined,
      approvalChoice ? kpiResolution : undefined,
      approvalChoice ? resolvedMemberPersonBinding : undefined,
      decisionChoice === "merged" ? effectiveTargetPersonId : undefined,
      decisionChoice === "approved_update" ? resolvedPersonMappings : undefined,
    );
    setIsSubmitting(false);
    if (error) {
      setActionError(error);
      return;
    }
    // A decision that does not close the case (for example waiting for a second approval) does not
    // change the status, so the form is cleared here.
    setShowConfirmation(false);
    setDecisionChoice(null);
    setNote("");
    setSelectedFieldIds([]);
    setActionNotice(copy.noticeWaitingSecondReviewer);
  };

  const submitCorrection = async (
    values: Record<string, string>,
    resolutions?: MetadataCompletionResolutions,
  ) => {
    if (isSubmitting) return;
    setIsSubmitting(true);
    setActionError(undefined);
    const error = await onResubmit(values, evidenceNote.trim(), resolutions);
    setIsSubmitting(false);
    if (error) setActionError(error);
  };

  if (state.status === "needs_fix" && state.fixRequest) {
    if (!capabilities.canSubmitCorrection) {
      return (
        <section
          aria-labelledby="audit-correction-title"
          className={drawerStyles.reviewDecisionSection}
        >
          <AuditReviewSectionHeading
            id="audit-correction-title"
            index={decisionIndex}
            meta={copy.correctionReadOnly.meta}
            title={copy.correctionReadOnly.title}
          />
          <NexusWorkspaceNotice tone="danger">
            {state.fixRequest.reason}
          </NexusWorkspaceNotice>
          <div className={drawerStyles.reviewCorrectionRequest}>
            <dl>
              <div>
                <dt>{copy.correctionReadOnly.statusLabel}</dt>
                <dd>{copy.correctionReadOnly.statusValue}</dd>
              </div>
              <div>
                <dt>{copy.correctionReadOnly.assigneeLabel}</dt>
                <dd>
                  {state.fixRequest.assigneeLabel ??
                    copy.correctionReadOnly.assigneeFallback}
                </dd>
              </div>
            </dl>
            <div>
              <strong>{copy.correctionReadOnly.fieldsHeading}</strong>
              <ul>
                {correctionFields.map((item) => (
                  <li key={item.id}>{item.label}</li>
                ))}
              </ul>
            </div>
            <p>{copy.correctionReadOnly.note}</p>
          </div>
          <div className={drawerStyles.reviewDecisionActions}>
            <NexusWorkspaceButton onClick={onClose} type="button">
              {copy.correctionReadOnly.closeButton}
            </NexusWorkspaceButton>
          </div>
        </section>
      );
    }

    return (
      <section
        aria-labelledby="audit-correction-title"
        className={drawerStyles.reviewDecisionSection}
      >
        <AuditReviewSectionHeading
          id="audit-correction-title"
          index={decisionIndex}
          meta={fill(copy.correctionForm.metaCount, {
            count: correctionFields.length.toLocaleString(intl),
          })}
          title={copy.correctionForm.title}
        />
        <NexusWorkspaceNotice tone="danger">
          {state.fixRequest.reason}
        </NexusWorkspaceNotice>
        <div className={drawerStyles.reviewCorrectionFields}>
          {correctionFields.map((item) => {
            const fieldId = `correction-${record.id}-${item.id}`;
            const metadataConfig = isMetadataCompletionFieldKey(item.id)
              ? metadataCompletionFieldConfigs(mcText)[item.id]
              : undefined;
            const inputConfig = item.input;
            const error = correctionErrors[item.id];
            const updateDraft = (value: string) =>
              setDraft((current) => {
                if (item.id !== "record_type" || !record.manualSubmission) {
                  return { ...current, [item.id]: value };
                }
                const definition =
                  manualSubmissionDefinitions(msText)[
                    record.manualSubmission.domain
                  ];
                const previous = manualSubtype(
                  msText,
                  record.manualSubmission.domain,
                  current.record_type ?? record.manualSubmission.recordType,
                );
                const nextSubtype = manualSubtype(
                  msText,
                  record.manualSubmission.domain,
                  value,
                );
                const next: Record<string, string> = {
                  ...current,
                  record_type: value,
                };
                const nextFields = new Map(
                  (nextSubtype?.fields ?? []).map((field) => [
                    field.key,
                    field,
                  ]),
                );
                for (const previousField of previous?.fields ?? []) {
                  const nextField = nextFields.get(previousField.key);
                  if (
                    !nextField ||
                    nextField.label !== previousField.label ||
                    nextField.type !== previousField.type
                  ) {
                    next[previousField.key] = "";
                  }
                }
                const previousTitleLabel =
                  previous?.titleFieldLabel ?? definition.titleFieldLabel;
                const nextTitleLabel =
                  nextSubtype?.titleFieldLabel ?? definition.titleFieldLabel;
                const nextTitleVisible = Boolean(
                  nextSubtype &&
                    (nextSubtype.titleRequired !== false ||
                      nextSubtype.titleOptional),
                );
                if (
                  !nextTitleVisible ||
                  previousTitleLabel !== nextTitleLabel
                ) {
                  next.title = "";
                }
                return next;
              });

            if (
              isCompletionCorrection &&
              isMetadataCompletionFieldKey(item.id)
            ) {
              const key = item.id;
              const resolution =
                resolutionDraft[key] ??
                createEmptyMetadataCompletionResolution();
              const updateResolution = (update: Partial<typeof resolution>) =>
                setResolutionDraft((current) => ({
                  ...current,
                  [key]: { ...resolution, ...update },
                }));

              return (
                <div className={drawerStyles.reviewTextField} key={item.id}>
                  <span>{item.label}</span>
                  <select
                    aria-label={fill(copy.correctionForm.selectResolutionAria, {
                      label: item.label,
                    })}
                    onChange={(event) =>
                      updateResolution({
                        reason: "",
                        status: event.currentTarget
                          .value as typeof resolution.status,
                        value: "",
                      })
                    }
                    value={resolution.status}
                  >
                    {metadataCompletionResolutionChoices(mcText, key).map(
                      (option) => (
                        <option key={option.status} value={option.status}>
                          {option.label}
                        </option>
                      ),
                    )}
                  </select>
                  {resolution.status === "provided" ? (
                    metadataConfig?.type === "choice" ? (
                      <select
                        aria-describedby={
                          error ? `${fieldId}-error` : undefined
                        }
                        aria-invalid={error ? true : undefined}
                        id={fieldId}
                        onChange={(event) =>
                          updateResolution({ value: event.currentTarget.value })
                        }
                        value={resolution.value}
                      >
                        <option value="">{metadataConfig.placeholder}</option>
                        {metadataConfig.choices?.map((choice) => (
                          <option key={choice} value={choice}>
                            {metadataCompletionChoiceLabel(mcText, choice)}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        aria-describedby={
                          error ? `${fieldId}-error` : undefined
                        }
                        aria-invalid={error ? true : undefined}
                        id={fieldId}
                        inputMode={metadataConfig?.inputMode}
                        maxLength={metadataConfig?.maxLength}
                        onChange={(event) =>
                          updateResolution({ value: event.currentTarget.value })
                        }
                        type={metadataConfig?.type === "url" ? "url" : "text"}
                        value={resolution.value}
                      />
                    )
                  ) : (
                    <textarea
                      aria-describedby={error ? `${fieldId}-error` : undefined}
                      aria-invalid={error ? true : undefined}
                      id={fieldId}
                      maxLength={AUDIT_REVIEW_REASON_MAX_LENGTH}
                      onChange={(event) =>
                        updateResolution({ reason: event.currentTarget.value })
                      }
                      placeholder={fill(copy.correctionForm.reasonPlaceholder, {
                        status:
                          mcText.resolutionLabels[
                            resolution.status
                          ].toLowerCase(),
                      })}
                      rows={3}
                      value={resolution.reason}
                    />
                  )}
                  {error ? (
                    <small
                      className={drawerStyles.reviewFieldError}
                      id={`${fieldId}-error`}
                      role="alert"
                    >
                      {error}
                    </small>
                  ) : null}
                </div>
              );
            }

            return (
              <label
                className={drawerStyles.reviewTextField}
                htmlFor={fieldId}
                key={item.id}
              >
                <span>{item.label}</span>
                {inputConfig?.type === "select" ? (
                  <select
                    aria-describedby={error ? `${fieldId}-error` : undefined}
                    aria-invalid={error ? true : undefined}
                    id={fieldId}
                    onChange={(event) => updateDraft(event.currentTarget.value)}
                    value={draft[item.id] ?? ""}
                  >
                    <option value="">
                      {fill(copy.correctionForm.selectFieldPlaceholder, {
                        label: item.label.toLowerCase(),
                      })}
                    </option>
                    {inputConfig.choices?.map((choice) => (
                      <option key={choice.value} value={choice.value}>
                        {choice.label}
                      </option>
                    ))}
                  </select>
                ) : inputConfig?.type === "textarea" ? (
                  <textarea
                    aria-describedby={error ? `${fieldId}-error` : undefined}
                    aria-invalid={error ? true : undefined}
                    id={fieldId}
                    onChange={(event) => updateDraft(event.currentTarget.value)}
                    rows={3}
                    value={draft[item.id] ?? ""}
                  />
                ) : (
                  <input
                    aria-describedby={error ? `${fieldId}-error` : undefined}
                    aria-invalid={error ? true : undefined}
                    id={fieldId}
                    min={inputConfig?.min}
                    onChange={(event) => updateDraft(event.currentTarget.value)}
                    type={
                      inputConfig?.type === "date" ||
                      inputConfig?.type === "number" ||
                      inputConfig?.type === "url"
                        ? inputConfig.type
                        : "text"
                    }
                    value={draft[item.id] ?? ""}
                  />
                )}
                {error ? (
                  <small
                    className={drawerStyles.reviewFieldError}
                    id={`${fieldId}-error`}
                    role="alert"
                  >
                    {error}
                  </small>
                ) : null}
              </label>
            );
          })}
        </div>
        <label className={drawerStyles.reviewTextField}>
          <span>
            {copy.correctionForm.evidenceLabel}{" "}
            <b>{copy.correctionForm.requiredTag}</b>
          </span>
          <textarea
            maxLength={AUDIT_REVIEW_NOTE_MAX_LENGTH}
            onChange={(event) => setEvidenceNote(event.currentTarget.value)}
            placeholder={copy.correctionForm.evidencePlaceholder}
            rows={4}
            value={evidenceNote}
          />
        </label>
        {actionError ? (
          <div className={drawerStyles.reviewActionError} role="alert">
            <NexusWorkspaceNotice tone="danger">
              {actionError}
            </NexusWorkspaceNotice>
          </div>
        ) : null}
        <div className={drawerStyles.reviewDecisionActions}>
          <NexusWorkspaceButton onClick={onClose} type="button">
            {copy.correctionForm.closeButton}
          </NexusWorkspaceButton>
          <NexusWorkspaceButton
            className={drawerStyles.reviewPrimaryAction}
            disabled={
              isSubmitting ||
              !correctionChanged ||
              !correctionComplete ||
              evidenceNote.trim().length === 0
            }
            onClick={() => {
              if (isCompletionCorrection) {
                const values = Object.fromEntries(
                  correctionFields.map((item) => {
                    if (!isMetadataCompletionFieldKey(item.id)) {
                      return [item.id, draft[item.id] ?? ""];
                    }
                    const resolution = normalizedCorrectionResolutions[item.id];
                    if (!resolution) return [item.id, ""];
                    return [
                      item.id,
                      resolution.status === "provided"
                        ? resolution.value
                        : `${mcText.resolutionLabels[resolution.status]} · ${resolution.reason}`,
                    ];
                  }),
                );
                void submitCorrection(values, effectiveCorrectionResolutions);
                return;
              }
              void submitCorrection(draft);
            }}
            tone="primary"
            type="button"
          >
            {isSubmitting
              ? copy.correctionForm.submittingButton
              : copy.correctionForm.resubmitButton}
          </NexusWorkspaceButton>
        </div>
      </section>
    );
  }

  if (state.status === "completed" && state.decision) {
    return (
      <section
        aria-labelledby="audit-final-decision-title"
        className={drawerStyles.reviewDecisionSection}
      >
        <AuditReviewSectionHeading
          id="audit-final-decision-title"
          index={decisionIndex}
          meta={copy.completed.meta}
          title={copy.completed.title}
        />
        <div
          className={drawerStyles.reviewFinalState}
          data-tone={state.decision.kind === "rejected" ? "danger" : "success"}
        >
          <strong>{state.decision.label}</strong>
          <p>{state.decision.note}</p>
        </div>
        {state.decision.appliedNote ? (
          <NexusWorkspaceNotice>
            {state.decision.appliedNote}
          </NexusWorkspaceNotice>
        ) : record.candidateKind === "metadata_completion" &&
          state.decision.kind === "approved_completion" ? (
          <NexusWorkspaceNotice>
            {copy.completed.approvedCompletionNote}
          </NexusWorkspaceNotice>
        ) : state.decision.kind !== "rejected" ? (
          <NexusWorkspaceNotice>
            {copy.completed.appliedOfficialNote}
          </NexusWorkspaceNotice>
        ) : null}
        <dl className={drawerStyles.reviewFinalMeta}>
          <div>
            <dt>{copy.completed.reviewerLabel}</dt>
            <dd>
              {state.decision.actor}
              {state.decision.selfReview ? copy.completed.selfReviewSuffix : ""}
            </dd>
          </div>
          <div>
            <dt>{copy.completed.decidedAtLabel}</dt>
            <dd>{formatAuditTimestamp(state.decision.occurredAt, locale)}</dd>
          </div>
          <div>
            <dt>{copy.completed.versionLabel}</dt>
            <dd>V{state.version}</dd>
          </div>
          {state.decision.targetRecordId ? (
            <div>
              <dt>{copy.completed.targetRecordLabel}</dt>
              <dd>{auditRecordLabel(state.decision.targetRecordId)}</dd>
            </div>
          ) : null}
        </dl>
        <div className={drawerStyles.reviewDecisionActions}>
          <NexusWorkspaceButton onClick={onClose} type="button">
            {copy.completed.closeButton}
          </NexusWorkspaceButton>
        </div>
      </section>
    );
  }

  if (!capabilities.canReview) {
    return (
      <section
        aria-labelledby="audit-review-access-title"
        className={drawerStyles.reviewDecisionSection}
      >
        <AuditReviewSectionHeading
          id="audit-review-access-title"
          index={decisionIndex}
          meta={copy.blocked.meta}
          title={copy.blocked.title}
        />
        <NexusWorkspaceNotice>
          {capabilities.reviewBlockReason === "unknown_submitter"
            ? copy.blocked.unknownSubmitter
            : capabilities.reviewBlockReason === "self_submitted"
              ? copy.blocked.selfSubmitted
              : copy.blocked.noAuthority}
        </NexusWorkspaceNotice>
        <div className={drawerStyles.reviewDecisionActions}>
          <NexusWorkspaceButton onClick={onClose} type="button">
            {copy.blocked.closeButton}
          </NexusWorkspaceButton>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="audit-decision-title"
      className={drawerStyles.reviewDecisionSection}
    >
      <AuditReviewSectionHeading
        id="audit-decision-title"
        index={decisionIndex}
        title={form.title}
      />

      {capabilities.selfReview ? (
        <NexusWorkspaceNotice>{form.selfReviewNotice}</NexusWorkspaceNotice>
      ) : null}

      {matching?.state === "loading" ? (
        <NexusWorkspaceNotice>
          {form.matchingLoadingNotice}
        </NexusWorkspaceNotice>
      ) : matching?.state === "error" ? (
        <NexusWorkspaceNotice tone="danger">
          {form.matchingErrorNotice}
        </NexusWorkspaceNotice>
      ) : matchingIsStale ? (
        <NexusWorkspaceNotice tone="danger">
          {form.matchingStaleNotice}
        </NexusWorkspaceNotice>
      ) : null}

      {actionNotice ? (
        <NexusWorkspaceNotice tone="success">
          {actionNotice}
        </NexusWorkspaceNotice>
      ) : null}

      {resolvesKpi ? (
        <div className={drawerStyles.reviewTextField}>
          <span>{form.kpiSectionLabel}</span>
          <select
            aria-label={form.kpiSectionAria}
            onChange={(event) => {
              const status = event.currentTarget.value as
                | AuditKpiResolution["status"]
                | "";
              setKpiResolutionStatus(status);
              setSelectedKpiIds(
                status === "changed"
                  ? record.kpiLinks.map((link) => link.indicator.id)
                  : [],
              );
              setShowConfirmation(false);
            }}
            value={kpiResolutionStatus}
          >
            <option value="">{form.kpiSelectPrompt}</option>
            {record.kpiLinks.length > 0 ? (
              <option value="confirmed">
                {fill(form.kpiConfirmPrefix, {
                  ids: record.kpiLinks
                    .map((link) => link.indicator.id)
                    .join(", "),
                })}
              </option>
            ) : null}
            <option value="changed">{form.kpiChangeOption}</option>
            <option value="removed">{form.kpiRemoveOption}</option>
            <option value="undetermined">{form.kpiUndeterminedOption}</option>
          </select>
          {kpiResolutionStatus === "changed" ? (
            <div className={drawerStyles.reviewKpiSelection}>
              <select
                aria-label={form.kpiAddAria}
                onChange={(event) => {
                  const indicatorId = event.currentTarget
                    .value as NexusKmIndicatorId;
                  if (indicatorId && !selectedKpiIds.includes(indicatorId)) {
                    setSelectedKpiIds((current) => [...current, indicatorId]);
                  }
                  setShowConfirmation(false);
                }}
                value=""
              >
                <option value="">{form.kpiAddOption}</option>
                <optgroup
                  label={fill(form.kpiGroupFromFamily, {
                    family: kpiFamilyLabel,
                  })}
                >
                  {kpiChoices.matching
                    .filter(
                      (indicator) => !selectedKpiIds.includes(indicator.id),
                    )
                    .map((indicator) => (
                      <option key={indicator.id} value={indicator.id}>
                        {indicator.id} · {indicator.label}
                      </option>
                    ))}
                </optgroup>
                <optgroup label={form.kpiGroupUnmonitored}>
                  {kpiChoices.unmonitored
                    .filter(
                      (indicator) => !selectedKpiIds.includes(indicator.id),
                    )
                    .map((indicator) => (
                      <option key={indicator.id} value={indicator.id}>
                        {indicator.id} · {indicator.label}
                      </option>
                    ))}
                </optgroup>
              </select>
              {selectedKpiIds.length > 0 ? (
                <ul aria-label={form.kpiSelectedListAria}>
                  {selectedKpiIds.map((indicatorId) => {
                    const indicator = kmIndicator(indicatorId);

                    return (
                      <li key={indicatorId}>
                        <span>
                          <strong>{indicator.id}</strong>
                          {indicator.label}
                        </span>
                        <button
                          aria-label={fill(form.kpiRemoveAria, {
                            id: indicator.id,
                          })}
                          onClick={() => {
                            setSelectedKpiIds((current) =>
                              current.filter((item) => item !== indicatorId),
                            );
                            setShowConfirmation(false);
                          }}
                          type="button"
                        >
                          {form.kpiRemoveButton}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <small>{form.kpiRequiredHint}</small>
              )}
            </div>
          ) : null}
        </div>
      ) : null}

      {memberPersonBindingRequired ? (
        <div className={drawerStyles.reviewTextField}>
          <span>{form.memberPersonLabel}</span>
          <select
            aria-label={form.memberPersonAria}
            onChange={(event) => {
              setSelectedMemberPersonId(event.currentTarget.value);
              setSelectedTargetPersonId("");
              setShowConfirmation(false);
            }}
            value={selectedMemberPersonId}
          >
            <option value="">{form.memberPersonPlaceholder}</option>
            {personOptions.map((person) => (
              <option key={person.id} value={person.id}>
                {person.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {updatePersonMappingRequired && personField ? (
        <div className={drawerStyles.reviewTextField}>
          <span>{form.personMappingLabel}</span>
          {personOptions.map((candidatePerson) => {
            const isMemberPerson =
              candidatePerson.id === selectedMemberPersonId;
            const availableTargets = targetPeople.filter(
              (targetPerson) =>
                !isMemberPerson ||
                !targetPerson.memberId ||
                targetPerson.memberId === record.memberId,
            );
            return (
              <label key={candidatePerson.id}>
                <span>{candidatePerson.name}</span>
                <select
                  aria-label={fill(form.personMappingAria, {
                    name: candidatePerson.name,
                  })}
                  onChange={(event) => {
                    setPersonMappingSelections((current) => ({
                      ...current,
                      [candidatePerson.id]: event.currentTarget.value,
                    }));
                    setShowConfirmation(false);
                  }}
                  value={personMappingChoices[candidatePerson.id] ?? ""}
                >
                  <option value="">{form.personMappingPlaceholder}</option>
                  <option value={newOfficialPersonValue}>
                    {form.personNewOption}
                  </option>
                  {availableTargets.map((targetPerson) => (
                    <option key={targetPerson.id} value={targetPerson.id}>
                      {targetPerson.name}
                      {targetPerson.memberId ? form.personBoundSuffix : ""}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
          {!personMappingsUnique ? (
            <small role="alert">{form.personMappingDuplicateError}</small>
          ) : null}
        </div>
      ) : null}

      {decisionChoice === "merged" && memberPersonBindingRequired ? (
        compatibleMemberTargets.length > 0 ? (
          <div className={drawerStyles.reviewTextField}>
            <span>{form.targetPersonLabel}</span>
            <select
              aria-label={form.targetPersonAria}
              disabled={Boolean(existingBoundTarget)}
              onChange={(event) => {
                setSelectedTargetPersonId(event.currentTarget.value);
                setShowConfirmation(false);
              }}
              value={effectiveTargetPersonId ?? ""}
            >
              <option value="">{form.targetPersonPlaceholder}</option>
              {compatibleMemberTargets.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                  {person.memberId === record.memberId
                    ? form.targetPersonBoundSuffix
                    : ""}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <NexusWorkspaceNotice tone="danger">
            {form.targetPersonUnavailableNotice}
          </NexusWorkspaceNotice>
        )
      ) : null}

      {record.promotionBlockedReason ? (
        <NexusWorkspaceNotice tone="danger">
          {fill(form.promotionBlockedSuffix, {
            reason: localizePromotionBlockedReason(
              record.promotionBlockedReason,
              form,
            ),
          })}
        </NexusWorkspaceNotice>
      ) : null}

      <fieldset className={drawerStyles.reviewDecisionChoices}>
        <legend>{form.choicesLegend}</legend>
        {record.candidateKind === "new_record" && selectedMatch ? (
          <label
            data-disabled={
              matchingIsStale || !capabilities.canApprove || undefined
            }
            data-selected={decisionChoice === "merged" || undefined}
          >
            <input
              checked={decisionChoice === "merged"}
              disabled={matchingIsStale || !capabilities.canApprove}
              name={`decision-${record.id}`}
              onChange={() => selectDecision("merged")}
              type="radio"
            />
            <span className={drawerStyles.reviewRadio} />
            <span>
              <strong>
                {fill(form.mergeTitle, {
                  id: auditRecordLabel(selectedMatch.id),
                })}
              </strong>
            </span>
          </label>
        ) : null}
        {record.candidateKind === "new_record" ? (
          <label
            data-disabled={
              exactIdentifier ||
              matchingIsStale ||
              !capabilities.canApprove ||
              undefined
            }
            data-selected={decisionChoice === "approved_new" || undefined}
          >
            <input
              checked={decisionChoice === "approved_new"}
              disabled={
                exactIdentifier || matchingIsStale || !capabilities.canApprove
              }
              name={`decision-${record.id}`}
              onChange={() => selectDecision("approved_new")}
              type="radio"
            />
            <span className={drawerStyles.reviewRadio} />
            <span>
              <strong>{form.approveNewTitle}</strong>
              {exactIdentifier ? (
                <small>{form.approveNewExactIdentifier}</small>
              ) : matchingIsStale ? (
                <small>{form.approveNewStale}</small>
              ) : null}
            </span>
          </label>
        ) : null}
        {record.candidateKind === "record_update" ? (
          <label
            data-disabled={
              !selectedMatch ||
              matchingIsStale ||
              !capabilities.canApprove ||
              undefined
            }
            data-selected={decisionChoice === "approved_update" || undefined}
          >
            <input
              checked={decisionChoice === "approved_update"}
              disabled={
                !selectedMatch || matchingIsStale || !capabilities.canApprove
              }
              name={`decision-${record.id}`}
              onChange={() => selectDecision("approved_update")}
              type="radio"
            />
            <span className={drawerStyles.reviewRadio} />
            <span>
              <strong>
                {fill(form.updateTitle, {
                  id: selectedMatch
                    ? auditRecordLabel(selectedMatch.id)
                    : form.selectedMatchFallback,
                })}
              </strong>
            </span>
          </label>
        ) : null}
        {record.candidateKind === "metadata_completion" ? (
          <label
            data-disabled={
              !selectedMatch || !capabilities.canApprove || undefined
            }
            data-selected={
              decisionChoice === "approved_completion" || undefined
            }
          >
            <input
              checked={decisionChoice === "approved_completion"}
              disabled={!selectedMatch || !capabilities.canApprove}
              name={`decision-${record.id}`}
              onChange={() => selectDecision("approved_completion")}
              type="radio"
            />
            <span className={drawerStyles.reviewRadio} />
            <span>
              <strong>{form.completionTitle}</strong>
            </span>
          </label>
        ) : null}
        <label
          data-disabled={!capabilities.canRequestChanges || undefined}
          data-selected={decisionChoice === "changes_requested" || undefined}
        >
          <input
            checked={decisionChoice === "changes_requested"}
            disabled={!capabilities.canRequestChanges}
            name={`decision-${record.id}`}
            onChange={() => selectDecision("changes_requested")}
            type="radio"
          />
          <span className={drawerStyles.reviewRadio} />
          <span>
            <strong>{form.requestChangesTitle}</strong>
          </span>
        </label>
        <label
          data-disabled={!capabilities.canReject || undefined}
          data-selected={decisionChoice === "rejected" || undefined}
        >
          <input
            checked={decisionChoice === "rejected"}
            disabled={!capabilities.canReject}
            name={`decision-${record.id}`}
            onChange={() => selectDecision("rejected")}
            type="radio"
          />
          <span className={drawerStyles.reviewRadio} />
          <span>
            <strong>
              {record.candidateKind === "metadata_completion"
                ? form.rejectProposalTitle
                : form.rejectCandidateTitle}
            </strong>
          </span>
        </label>
      </fieldset>

      {decisionChoice ? (
        <div className={drawerStyles.reviewDecisionImpact}>
          <span>{form.consequenceEyebrow}</span>
          <strong>{consequence.title}</strong>
          <p>{consequence.body}</p>
        </div>
      ) : null}

      {decisionChoice === "changes_requested" ? (
        <fieldset className={drawerStyles.reviewFieldChoices}>
          <legend>
            {form.fieldsLegend} <b>{copy.correctionForm.requiredTag}</b>
          </legend>
          <div>
            {record.fields.map((item) => (
              <label key={item.id}>
                <input
                  checked={selectedFieldIds.includes(item.id)}
                  onChange={() => toggleField(item.id)}
                  type="checkbox"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

      <label className={drawerStyles.reviewTextField}>
        <span>
          {form.noteLabel} <b>{copy.correctionForm.requiredTag}</b>
        </span>
        <textarea
          maxLength={AUDIT_REVIEW_NOTE_MAX_LENGTH}
          onChange={(event) => {
            setNote(event.currentTarget.value);
            setShowConfirmation(false);
          }}
          placeholder={form.notePlaceholder}
          rows={4}
          value={note}
        />
        <small>
          {fill(form.noteCounter, {
            count: note.length.toLocaleString(intl),
            max: AUDIT_REVIEW_NOTE_MAX_LENGTH.toLocaleString(intl),
          })}
        </small>
      </label>

      {actionError ? (
        <div className={drawerStyles.reviewActionError} role="alert">
          <NexusWorkspaceNotice tone="danger">
            {actionError}
          </NexusWorkspaceNotice>
        </div>
      ) : null}

      {showConfirmation && decisionChoice ? (
        <output className={drawerStyles.reviewConfirmation}>
          <div>
            <span>{form.confirmEyebrow}</span>
            <strong>{consequence.title}</strong>
          </div>
          <div>
            <NexusWorkspaceButton
              disabled={isSubmitting}
              onClick={() => setShowConfirmation(false)}
              type="button"
            >
              {form.backButton}
            </NexusWorkspaceButton>
            <NexusWorkspaceButton
              className={drawerStyles.reviewPrimaryAction}
              disabled={isSubmitting}
              onClick={() => void confirmDecision()}
              tone="primary"
              type="button"
            >
              {isSubmitting ? form.savingButton : form.confirmSaveButton}
            </NexusWorkspaceButton>
          </div>
        </output>
      ) : (
        <div className={drawerStyles.reviewDecisionFooter}>
          <NexusWorkspaceButton
            className={drawerStyles.reviewPrimaryAction}
            disabled={!decisionReady}
            onClick={() => setShowConfirmation(true)}
            tone="primary"
            type="button"
          >
            {form.reviewBeforeSaveButton}
          </NexusWorkspaceButton>
        </div>
      )}
    </section>
  );
}
