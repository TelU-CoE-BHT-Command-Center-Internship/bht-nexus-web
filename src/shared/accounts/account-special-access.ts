"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { fill } from "@/i18n/fill";
import { getAccountPermissions } from "@/lib/api-accounts";
import type { AccountsText } from "@/shared/accounts/accounts-text";

/**
 * Number of special access adjustments of one account, or that it is being read or cannot be read
 * by the viewer.
 */
export type NexusAccountSpecialAccess = number | "loading" | "unavailable";

export type NexusAccountSpecialAccessReader = {
  countFor: (accountId: string) => NexusAccountSpecialAccess;
  request: (accountId: string) => void;
};

export function nexusAccountSpecialAccessLabel(
  text: AccountsText,
  count: NexusAccountSpecialAccess,
) {
  if (count === "loading") return text.memeriksa;
  if (count === "unavailable") return text.belumDapatDibaca;
  return count > 0
    ? fill(text.jumlahPenyesuaian, { count })
    : text.mengikutiPeran;
}

/**
 * Read only when it needs to be shown, so the account list does not read each account's permissions
 * one by one.
 */
export function useNexusAccountSpecialAccess(
  canRead: boolean,
): NexusAccountSpecialAccessReader {
  const [counts, setCounts] = useState<
    Record<string, NexusAccountSpecialAccess>
  >({});
  const requested = useRef(new Set<string>());

  const request = useCallback(
    (accountId: string) => {
      if (!canRead || requested.current.has(accountId)) return;
      requested.current.add(accountId);
      getAccountPermissions(accountId)
        .then((result) => {
          const adjusted = result.permissions.filter(
            (permission) => permission.overrideStatus !== "inherited",
          ).length;
          setCounts((current) => ({ ...current, [accountId]: adjusted }));
        })
        .catch(() => {
          // The next request for this account reads again.
          requested.current.delete(accountId);
          setCounts((current) => ({ ...current, [accountId]: "unavailable" }));
        });
    },
    [canRead],
  );

  return useMemo(
    () => ({
      countFor: (accountId) =>
        canRead ? (counts[accountId] ?? "loading") : "unavailable",
      request,
    }),
    [canRead, counts, request],
  );
}
