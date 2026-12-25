"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { nexusServerRoleLabel } from "@/components/shell/workspace-access";
import { formatAuditTimestamp } from "@/components/workspace/workspace-format";
import type { Locale } from "@/i18n/locales";
import { useLocale } from "@/i18n/use-locale";
import { apiErrorKind, apiErrorMessage } from "@/lib/api-client";
import {
  getMember,
  listAllMembers,
  type MemberDetail,
  type MemberSummary,
  type MemberWriteBody,
} from "@/lib/api-members";
import { useLoadEffect } from "@/lib/use-load-effect";
import type { NexusAccountStatus } from "@/shared/accounts/account-directory";
import { useNexusClusterScope } from "@/shared/cluster-scope/cluster-scope";
import { scholarProfileUrl } from "@/shared/members/member-identity";
import type {
  NexusMemberAccountAccess,
  NexusMemberRecord,
  NexusMemberViewRecord,
} from "@/shared/members/members-content";
import { membersText } from "@/shared/members/members-text";

/**
 * Translates server member data to the shape the Members page uses. The member ID is always the
 * server `public_id`.
 */

function optional(value: string | null | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function googleScholarUrl(id: string | null | undefined): string | undefined {
  return scholarProfileUrl(id);
}

function accountStatus(value: string): NexusAccountStatus | undefined {
  const status = value.toUpperCase();
  return status === "ACTIVE" || status === "INVITED" || status === "SUSPENDED"
    ? status
    : undefined;
}

function summaryAccess(
  access: MemberSummary["accountAccess"],
): NexusMemberAccountAccess {
  if (access?.kind === "LINKED" && access.userPublicId) {
    return {
      account: { email: access.email ?? "", id: access.userPublicId },
      kind: "LINKED",
    };
  }
  if (access?.kind === "CONFLICT") {
    return {
      accountIds: access.userPublicId ? [access.userPublicId] : [],
      kind: "CONFLICT",
    };
  }
  return { kind: "NONE" };
}

function detailAccess(
  access: MemberDetail["accountAccess"],
  locale: Locale,
): NexusMemberAccountAccess {
  if (access.kind === "LINKED" && access.account) {
    const roleLabels = access.account.roles.map((roleName) =>
      nexusServerRoleLabel(roleName, locale),
    );
    return {
      account: {
        email: access.account.email,
        id: access.account.publicId,
        roleLabel: roleLabels.length > 0 ? roleLabels.join(", ") : undefined,
        status: accountStatus(access.account.status),
      },
      kind: "LINKED",
    };
  }
  if (access.kind === "CONFLICT") {
    return {
      accountIds: access.account ? [access.account.publicId] : [],
      kind: "CONFLICT",
    };
  }
  return { kind: "NONE" };
}

function scholarIdFromUrl(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const match = /[?&]user=([^&#]+)/.exec(trimmed);
  return match ? decodeURIComponent(match[1]) : trimmed;
}

/** Server input from the member record that the profile form composes. */
export function memberWriteBodyFromRecord(
  record: NexusMemberRecord,
): MemberWriteBody {
  const preferred = record.identity.preferredName.trim();
  return {
    divisionPublicId: record.division?.publicId ?? null,
    alternateEmail: record.contact.alternateEmail ?? null,
    biography: record.biography || null,
    coeAssignment: record.coeAssignment || null,
    googleScholarId: scholarIdFromUrl(record.academic.googleScholar),
    institutionalEmail: record.contact.institutionalEmail ?? null,
    isPublic: record.membership.publicProfile,
    joinedAt: record.membership.joinedAt,
    name: record.name,
    office: record.affiliation.office ?? null,
    orcid: record.academic.orcid ?? null,
    phone: record.contact.phone ?? null,
    preferredName: preferred && preferred !== record.name ? preferred : null,
    primaryExpertise: record.expertise.primary ?? null,
    primaryUnit: record.affiliation.primaryUnit,
    researcherId: record.academic.researcherId ?? null,
    scopusId: record.academic.scopusAuthorId ?? null,
    secondaryExpertise: record.expertise.secondary,
    sintaId: record.academic.sintaId ?? null,
    status: record.membership.status,
  };
}

export function nexusMemberFromSummary(
  summary: MemberSummary,
): NexusMemberViewRecord {
  return {
    division: summary.division ?? undefined,
    academic: {
      googleScholar: googleScholarUrl(summary.googleScholarId),
      orcid: optional(summary.orcid),
      researcherId: optional(summary.researcherId),
      scopusAuthorId: optional(summary.scopusId),
      sintaId: optional(summary.sintaId),
    },
    accountAccess: summaryAccess(summary.accountAccess),
    affiliation: {
      institution: "",
      office: optional(summary.office),
      primaryUnit: summary.primaryUnit ?? "",
    },
    avatarSrc: optional(summary.avatarSrc),
    biography: "",
    coeAssignment: summary.coeAssignment?.trim() ?? "",
    contact: {},
    expertise: {
      primary: optional(summary.primaryExpertise),
      secondary: summary.secondaryExpertise ?? [],
    },
    id: summary.publicId,
    identity: {
      preferredName: optional(summary.preferredName) ?? summary.name,
    },
    membership: {
      joinedAt: optional(summary.joinedAt),
      publicProfile: summary.isPublic,
      status: summary.status,
    },
    name: summary.name,
  };
}

export function nexusMemberFromDetail(
  detail: MemberDetail,
  locale: Locale,
): NexusMemberViewRecord {
  return {
    division: detail.division ?? undefined,
    academic: {
      googleScholar: googleScholarUrl(detail.academic.googleScholarId),
      orcid: optional(detail.academic.orcid),
      researcherId: optional(detail.academic.researcherId),
      scopusAuthorId: optional(detail.academic.scopusId),
      sintaId: optional(detail.academic.sintaId),
    },
    accountAccess: detailAccess(detail.accountAccess, locale),
    affiliation: {
      institution: detail.affiliation.institution,
      office: optional(detail.affiliation.office),
      primaryUnit: detail.affiliation.primaryUnit,
    },
    avatarOriginalSrc: optional(detail.avatarOriginalSrc),
    avatarPosition: detail.avatarPosition ?? undefined,
    avatarSrc: optional(detail.avatarSrc),
    biography: detail.biography?.trim() ?? "",
    coeAssignment: detail.coeAssignment?.trim() ?? "",
    contact: {
      alternateEmail: optional(detail.contact.alternateEmail),
      institutionalEmail: optional(detail.contact.institutionalEmail),
      phone: optional(detail.contact.phone),
    },
    expertise: {
      primary: optional(detail.expertise.primary),
      secondary: detail.expertise.secondary,
    },
    id: detail.publicId,
    identity: {
      preferredName: optional(detail.preferredName) ?? detail.name,
    },
    membership: {
      joinedAt: optional(detail.membership.joinedAt),
      publicProfile: detail.membership.isPublic,
      status: detail.membership.status,
    },
    name: detail.name,
    updatedAt: formatAuditTimestamp(detail.updatedAt, locale),
  };
}

export type NexusLoadState = "error" | "loading" | "ready";

/** Member directory from the server, loaded once per page visit. */
export function useNexusMemberDirectory() {
  const locale = useLocale();
  const text = membersText(locale);
  const { divisionPublicId } = useNexusClusterScope();
  const [records, setRecords] = useState<NexusMemberViewRecord[]>([]);
  const [state, setState] = useState<NexusLoadState>("loading");
  const [errorMessage, setErrorMessage] = useState<string>();
  const latestRequest = useRef(0);

  const load = useCallback(
    (silent = false) => {
      const request = ++latestRequest.current;
      if (!silent) setState("loading");
      listAllMembers({ divisionPublicId })
        .then((members) => {
          if (request !== latestRequest.current) return;
          setRecords(members.map(nexusMemberFromSummary));
          setState("ready");
        })
        .catch((error: unknown) => {
          if (request !== latestRequest.current) return;
          setErrorMessage(
            apiErrorMessage(
              error,
              text.direktoriAnggotaBelumDapatDimuat2,
              locale,
            ),
          );
          setState("error");
        });
    },
    [divisionPublicId, locale, text.direktoriAnggotaBelumDapatDimuat2],
  );

  useLoadEffect(load);

  const retry = useCallback(() => load(), [load]);
  const refresh = useCallback(() => load(true), [load]);

  return { errorMessage, records, refresh, retry, state };
}

type DetailState = {
  errorMessage?: string;
  notFound?: boolean;
  record?: NexusMemberViewRecord;
  state: NexusLoadState | "idle";
};

/** Detail of one member; the result is kept while the page is open. */
export function useNexusMemberDetail(publicId: string | undefined) {
  const locale = useLocale();
  const text = membersText(locale);
  const cache = useRef(new Map<string, NexusMemberViewRecord>());
  const latestRequest = useRef(0);
  const [detail, setDetail] = useState<DetailState>({ state: "idle" });

  const load = useCallback(
    (memberId: string | undefined) => {
      const request = ++latestRequest.current;
      if (!memberId) {
        setDetail({ state: "idle" });
        return;
      }
      const cached = cache.current.get(memberId);
      if (cached) {
        setDetail({ record: cached, state: "ready" });
        return;
      }
      setDetail({ state: "loading" });
      getMember(memberId)
        .then((member) => {
          if (request !== latestRequest.current) return;
          const record = nexusMemberFromDetail(member, locale);
          cache.current.set(memberId, record);
          setDetail({ record, state: "ready" });
        })
        .catch((error: unknown) => {
          if (request !== latestRequest.current) return;
          setDetail({
            errorMessage: apiErrorMessage(
              error,
              text.rincianAnggotaBelumDapatDimuat,
              locale,
            ),
            notFound: apiErrorKind(error) === "not-found",
            state: "error",
          });
        });
    },
    [locale, text.rincianAnggotaBelumDapatDimuat],
  );

  useEffect(() => {
    load(publicId);
    return () => {
      latestRequest.current += 1;
    };
  }, [load, publicId]);

  const retry = useCallback(() => load(publicId), [load, publicId]);
  /** Reads one member again after a change, bypassing the stored result. */
  const reload = useCallback(
    (memberId: string) => {
      cache.current.delete(memberId);
      load(memberId);
    },
    [load],
  );

  return { ...detail, reload, retry };
}
