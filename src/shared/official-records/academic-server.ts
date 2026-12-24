"use client";

import { useCallback } from "react";
import {
  formatAuditTimestamp,
  personInitials,
} from "@/components/workspace/workspace-format";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import type { AcademicDetail, AcademicSummary } from "@/lib/api-house-records";
import { divideEmptyFields } from "@/shared/metadata-completion/metadata-completion-model";
import type {
  AcademicCompletionFieldKey,
  NexusAcademicView,
} from "@/shared/official-records/academic-content";
import { academicText } from "@/shared/official-records/academic-text";
import {
  useNexusHouseCatalog,
  useNexusHouseDetail,
} from "@/shared/official-records/house-records";
import { kmLinksFromCodes } from "@/shared/official-records/record-metadata";

/**
 * Translates server academic activities to the shape of their page. The student identity is
 * replaced by the participant code from the server.
 */

const evidenceNoteKeys = {
  public: "dokumenSumberDapatDibukaMelalui",
  unrecorded: "sumberBelumMencatatTautanAtau",
} as const;

export function nexusAcademicFromServer(
  locale: Locale,
  summary: AcademicSummary,
): NexusAcademicView {
  const text = academicText(locale);
  const activity = summary.activityType;
  const isInternship = activity === "student_internship";
  /* Student competitions are recorded per team, without a single study program. */
  const programStudyApplies = activity !== "student_competition";
  const year = summary.year ?? undefined;
  const title = summary.title.trim();
  const programStudy = summary.programStudy ?? undefined;
  const duration = summary.duration ?? undefined;
  const evidenceUrl = summary.evidenceUrl ?? undefined;
  const evidenceStatus = evidenceUrl ? "public" : "unrecorded";
  const mentors = [...(summary.mentors ?? [])]
    .sort((a, b) => a.mentorOrder - b.mentorOrder)
    .map((mentor) => ({
      id: `${summary.publicId}-mentor-${mentor.mentorOrder}`,
      initials: personInitials(mentor.mentorNameRaw),
      memberId: mentor.memberPublicId ?? undefined,
      name: mentor.mentorNameRaw,
    }));
  const emptyFields: AcademicCompletionFieldKey[] = [
    ...(title ? [] : (["title"] as const)),
    ...(programStudyApplies && !programStudy
      ? (["programStudy"] as const)
      : []),
    ...(isInternship && !duration ? (["duration"] as const) : []),
    ...(isInternship && year === undefined ? (["year"] as const) : []),
    ...(evidenceStatus === "unrecorded" ? (["evidenceUrl"] as const) : []),
  ];

  return {
    activity,
    duration,
    evaluationPeriod: year ? String(year) : "",
    evidenceNote: text[evidenceNoteKeys[evidenceStatus]],
    evidenceStatus,
    evidenceUrl,
    id: summary.publicId,
    kmLinks: kmLinksFromCodes(summary.kmIndicators),
    mentors,
    mentorsKnown: summary.mentors !== undefined,
    ...divideEmptyFields(emptyFields, summary.fieldResolutions),
    participantCode: summary.participantCode,
    programStudy,
    provenance: [],
    publicId: summary.publicId,
    reportedQuarter: summary.reportedQuarter ?? undefined,
    title: summary.title,
    updatedAt: formatAuditTimestamp(
      summary.updatedAt ?? summary.createdAt,
      locale,
    ),
    year,
  };
}

export function useNexusAcademicCatalog(memberPublicId?: string) {
  const locale = useLocale();
  const text = academicText(locale);
  const toView = useCallback(
    (summary: AcademicSummary) => nexusAcademicFromServer(locale, summary),
    [locale],
  );
  return useNexusHouseCatalog(
    "academics",
    toView,
    text.kegiatanAkademikResmiBelumDapat,
    memberPublicId,
  );
}

export function useNexusAcademicDetail(publicId: string | null) {
  const locale = useLocale();
  const text = academicText(locale);
  const toView = useCallback(
    (detail: AcademicDetail) => nexusAcademicFromServer(locale, detail),
    [locale],
  );
  return useNexusHouseDetail(
    "academics",
    publicId,
    toView,
    text.rincianKegiatanAkademikBelumDapat,
  );
}
