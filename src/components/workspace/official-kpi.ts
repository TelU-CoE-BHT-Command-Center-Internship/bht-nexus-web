export type NexusOfficialKpiResolutionStatus =
  | "not_applicable"
  | "resolved"
  | "undetermined";

export function officialKpiEmptyCopy(
  status?: NexusOfficialKpiResolutionStatus,
) {
  if (status === "not_applicable") {
    return {
      detail:
        "Reviewer telah menetapkan bahwa rekam resmi ini tidak terkait indikator KM.",
      label: "Tidak terkait indikator KM",
      shortLabel: "Tidak terkait KM",
    };
  }
  if (status === "undetermined") {
    return {
      detail:
        "Reviewer belum dapat menentukan keterkaitan indikator dari bukti yang tersedia.",
      label: "Keterkaitan KM belum dapat ditentukan",
      shortLabel: "Belum ditentukan",
    };
  }
  return {
    detail:
      "Keterkaitan indikator dapat ditetapkan melalui Tinjauan setelah klasifikasinya dipastikan.",
    label: "Belum dikaitkan dengan indikator KM",
    shortLabel: "Belum dikaitkan",
  };
}

/**
 * Content of the KM Indicator cell in the official records table. The column is narrow, so a record
 * without an indicator uses a quiet compact marker; the full sentence stays in the record detail
 * and mobile card.
 */
export function officialKpiTableSignal(
  kmLinks: readonly { indicator: { id: string } }[],
  status?: NexusOfficialKpiResolutionStatus,
) {
  if (kmLinks.length === 0) {
    const copy = officialKpiEmptyCopy(status);
    return {
      primary: copy.shortLabel,
      subdued: true,
      title: copy.label,
      tone: "neutral" as const,
    };
  }
  return {
    primary: kmLinks.map((link) => link.indicator.id).join(", "),
    subdued: false,
    tone: "info" as const,
  };
}
