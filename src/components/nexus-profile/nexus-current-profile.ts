"use client";

import { useMemo } from "react";
import { useNexusAccessPolicySessionIfAvailable } from "@/components/nexus-access-policy/nexus-access-policy-session";
import { useNexusAccountSessionIfAvailable } from "@/components/nexus-account-session/nexus-account-session";
import { useNexusMemberSessionIfAvailable } from "@/components/nexus-member-session/nexus-member-session";
import { resolveNexusProfile } from "@/components/nexus-profile/nexus-profile-model";

const noMembers: never[] = [];
const noAccounts: never[] = [];

/**
 * Projection of name, avatar and completeness for the whole account directory. Administration and
 * access surfaces use this map so account aliases never become a second human profile source.
 */
export function useNexusProfileDirectory() {
  const accountSession = useNexusAccountSessionIfAvailable();
  const memberSession = useNexusMemberSessionIfAvailable();
  const accessPolicySession = useNexusAccessPolicySessionIfAvailable();
  const accounts = accountSession?.accounts ?? noAccounts;
  const members = memberSession?.records ?? noMembers;
  const roles = accessPolicySession?.roles ?? noAccounts;

  return useMemo(
    () =>
      new Map(
        accounts.map((account) => [
          account.id,
          resolveNexusProfile({ account, accounts, members, roles }),
        ]),
      ),
    [accounts, members, roles],
  );
}
