"use client";

import { fill } from "@/i18n/fill";
import { useLocale } from "@/i18n/use-locale";
import { sintaProfileUrl } from "@/shared/members/member-identity";
import type { NexusMemberRecord } from "@/shared/members/members-content";
import { membersText } from "@/shared/members/members-text";

export type NexusAcademicIdentifier = keyof NexusMemberRecord["academic"];

/**
 * Public profile address for each academic identifier. One definition is shared by the Members
 * directory and My Profile, so an identifier never shows as a link in one place and plain text in
 * another. Google Scholar is already stored as a profile URL and is used as it is.
 */
export function nexusAcademicProfileUrl(
  identifier: NexusAcademicIdentifier,
  value?: string,
) {
  const trimmed = value?.trim();
  if (!trimmed) return undefined;

  if (identifier === "googleScholar") return trimmed;
  if (identifier === "orcid") return `https://orcid.org/${trimmed}`;
  if (identifier === "sintaId") return sintaProfileUrl(trimmed);
  if (identifier === "scopusAuthorId") {
    return `https://www.scopus.com/authid/detail.uri?authorId=${trimmed}`;
  }
  return `https://www.webofscience.com/wos/author/record/${trimmed}`;
}

const identifierLabels: Record<NexusAcademicIdentifier, string> = {
  googleScholar: "Google Scholar",
  orcid: "ORCID iD",
  researcherId: "ResearcherID",
  scopusAuthorId: "Scopus Author ID",
  sintaId: "SINTA ID",
};

/**
 * Academic identifiers are links to their public profile, opened in a new tab so work in progress
 * is not left. The accessible name states the identifier type and the new tab, because the link
 * text itself is a number that explains nothing.
 */
export function NexusAcademicIdentifierValue({
  fallback,
  identifier,
  value,
}: {
  fallback?: string;
  identifier: NexusAcademicIdentifier;
  value?: string;
}) {
  const locale = useLocale();
  const text = membersText(locale);
  const notRecorded = fallback ?? text.belumTercatat;
  const href = nexusAcademicProfileUrl(identifier, value);
  if (!href) return <>{notRecorded}</>;

  const label =
    identifier === "googleScholar"
      ? text.bukaProfil
      : (value?.trim() ?? notRecorded);

  return (
    <a
      aria-label={fill(text.bukaProfilValuePadaTab, {
        value: identifierLabels[identifier],
      })}
      href={href}
      rel="noreferrer"
      target="_blank"
    >
      {label}
    </a>
  );
}
