"use client";

import { useCallback } from "react";
import {
  formatAuditTimestamp,
  personInitials,
} from "@/components/workspace/workspace-format";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import type {
  IntellectualPropertyDetail,
  IntellectualPropertySummary,
} from "@/lib/api-house-records";
import { divideEmptyFields } from "@/shared/metadata-completion/metadata-completion-model";
import {
  useNexusHouseCatalog,
  useNexusHouseDetail,
} from "@/shared/official-records/house-records";
import {
  type IntellectualPropertyCompletionFieldKey,
  type NexusIntellectualPropertyView,
  normalizeProjectedIntellectualProperty,
} from "@/shared/official-records/intellectual-property-content";
import { intellectualPropertyText } from "@/shared/official-records/intellectual-property-text";
import {
  formatRecordDate,
  kmLinksFromCodes,
} from "@/shared/official-records/record-metadata";

/**
 * Translates server intellectual property to the page shape. The server provides protection type,
 * registration number, submission date, registry, document link and creators as separate fields.
 */

const documentNoteKeys = {
  public: "dokumenPendaftaranDapatDibukaMelalui",
  unrecorded: "sumberBelumMencatatDokumenPendaftaran",
} as const;

export function nexusIntellectualPropertyFromServer(
  locale: Locale,
  summary: IntellectualPropertySummary,
): NexusIntellectualPropertyView {
  const text = intellectualPropertyText(locale);
  const protection = summary.protection;
  const year = summary.year ?? undefined;
  const registrationNumber = summary.registrationNumber ?? undefined;
  const documentUrl = summary.evidenceUrl ?? undefined;
  const documentAccess = documentUrl ? "public" : "unrecorded";
  const creators = [...(summary.creators ?? [])]
    .sort((a, b) => a.creatorOrder - b.creatorOrder)
    .map((creator) => ({
      id: `${summary.publicId}-creator-${creator.creatorOrder}`,
      initials: personInitials(creator.creatorNameRaw),
      memberId: creator.memberPublicId ?? undefined,
      name: creator.creatorNameRaw,
    }));
  const emptyFields: IntellectualPropertyCompletionFieldKey[] = [
    ...(protection === "unclassified" ? (["protectionType"] as const) : []),
    ...(year === undefined ? (["year"] as const) : []),
    ...(registrationNumber ? [] : (["registrationNumber"] as const)),
    ...(documentAccess === "unrecorded" ? (["documentUrl"] as const) : []),
  ];

  return normalizeProjectedIntellectualProperty(text, {
    creators,
    documentAccess,
    documentNote: text[documentNoteKeys[documentAccess]],
    documentUrl,
    evaluationPeriod: year ? String(year) : "",
    filedOn: summary.filedOn
      ? formatRecordDate(summary.filedOn, locale)
      : undefined,
    id: summary.publicId,
    kmLinks: kmLinksFromCodes(summary.kmIndicators),
    ...divideEmptyFields(emptyFields, summary.fieldResolutions),
    protection,
    provenance: [],
    publicId: summary.publicId,
    reportedQuarter: summary.reportedQuarter ?? undefined,
    registrationNumber,
    registry: summary.registry || text.belumTercatat,
    title: summary.title,
    updatedAt: formatAuditTimestamp(
      summary.updatedAt ?? summary.createdAt,
      locale,
    ),
    year,
  });
}

export function useNexusIntellectualPropertyCatalog(memberPublicId?: string) {
  const locale = useLocale();
  const text = intellectualPropertyText(locale);
  const toView = useCallback(
    (summary: IntellectualPropertySummary) =>
      nexusIntellectualPropertyFromServer(locale, summary),
    [locale],
  );
  return useNexusHouseCatalog(
    "intellectual-properties",
    toView,
    text.kekayaanIntelektualResmiBelumDapat,
    memberPublicId,
  );
}

export function useNexusIntellectualPropertyDetail(publicId: string | null) {
  const locale = useLocale();
  const text = intellectualPropertyText(locale);
  const toView = useCallback(
    (detail: IntellectualPropertyDetail) =>
      nexusIntellectualPropertyFromServer(locale, detail),
    [locale],
  );
  return useNexusHouseDetail(
    "intellectual-properties",
    publicId,
    toView,
    text.rincianKekayaanIntelektualBelumDapat,
  );
}
