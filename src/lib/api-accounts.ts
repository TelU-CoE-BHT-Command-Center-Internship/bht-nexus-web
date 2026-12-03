import { MAX_PAGE_SIZE } from "@configs/limits";
import { apiFetch, apiFetchPaginated } from "@/lib/api-client";
import type { ProfileAccountStatus } from "@/lib/api-profile";

/** Account summary in the Administration list, as the server answers it. */
export type AccountSummary = {
  createdAt: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  linkedMember: { publicId: string } | null;
  name: string;
  publicId: string;
  roles: { name: string; publicId: string }[];
  status: ProfileAccountStatus;
};

export function listAccounts(
  params: { limit?: number; page?: number } = {},
): Promise<{ data: AccountSummary[]; meta: { total: number } }> {
  /* Server default order: newest account first. */
  const search = new URLSearchParams();
  if (params.limit !== undefined) search.set("limit", String(params.limit));
  if (params.page !== undefined) search.set("page", String(params.page));
  return apiFetchPaginated(`/admin/accounts?${search.toString()}`);
}

/**
 * All registered accounts. The CoE account directory is small, so search and filter run on the page
 * without losing the summary counts.
 */
export async function listAllAccounts(): Promise<AccountSummary[]> {
  const accounts: AccountSummary[] = [];
  for (let page = 1; ; page += 1) {
    const result = await listAccounts({ limit: MAX_PAGE_SIZE, page });
    accounts.push(...result.data);
    if (result.data.length === 0 || accounts.length >= result.meta.total) {
      return accounts;
    }
  }
}

/** Account as the server answers after a change. */
export type AccountDetail = Omit<AccountSummary, "createdAt">;

function accountPath(publicId: string, suffix: string) {
  return `/admin/accounts/${encodeURIComponent(publicId)}${suffix}`;
}

/**
 * Creates an account awaiting activation. The owner activates it at first sign-in with the code
 * sent to their email.
 */
export function inviteAccount(input: {
  email: string;
  memberPublicId?: string;
  name: string;
  rolePublicId: string;
}): Promise<AccountDetail> {
  return apiFetch("/admin/accounts/invite", {
    body: JSON.stringify(input),
    method: "POST",
  });
}

/** Adds one role to the account; other existing roles are not revoked. */
export function assignAccountRole(
  publicId: string,
  rolePublicId: string,
): Promise<AccountDetail> {
  return apiFetch(accountPath(publicId, "/role"), {
    body: JSON.stringify({ rolePublicId }),
    method: "PATCH",
  });
}

/** Revokes one role from the account. */
export function revokeAccountRole(
  publicId: string,
  rolePublicId: string,
): Promise<void> {
  return apiFetch(
    `/users/${encodeURIComponent(publicId)}/roles/${encodeURIComponent(rolePublicId)}`,
    { method: "DELETE" },
  );
}

export function updateAccountStatus(
  publicId: string,
  status: "active" | "suspended",
): Promise<AccountDetail> {
  return apiFetch(accountPath(publicId, "/status"), {
    body: JSON.stringify({ status }),
    method: "PATCH",
  });
}

/** Links the account to one member, or removes the link with `null`. */
export function linkAccountMember(
  publicId: string,
  memberPublicId: string | null,
): Promise<AccountDetail> {
  return apiFetch(accountPath(publicId, "/link-member"), {
    body: JSON.stringify({ memberPublicId }),
    method: "PATCH",
  });
}

/**
 * One permission on an account: it comes from the role (`isInherited`), then can be added or
 * restricted for that account only.
 */
export type AccountPermissionEntry = {
  isEffective: boolean;
  isInherited: boolean;
  name: string;
  overrideStatus: "granted_override" | "inherited" | "revoked_override";
  publicId: string;
  reason: string | null;
};

export type AccountPermissions = {
  permissions: AccountPermissionEntry[];
  userPublicId: string;
};

/** All permissions on one account with its special adjustments. */
export function getAccountPermissions(
  publicId: string,
): Promise<AccountPermissions> {
  return apiFetch(accountPath(publicId, "/permissions"));
}

/**
 * Sets an account's special permission adjustment. `isGranted: null` removes the adjustment so the
 * permission follows the role again.
 */
export function overrideAccountPermissions(
  publicId: string,
  overrides: readonly {
    isGranted: boolean | null;
    permissionPublicId: string;
  }[],
): Promise<AccountPermissions> {
  return apiFetch(accountPath(publicId, "/permissions/override"), {
    body: JSON.stringify({ overrides }),
    method: "PUT",
  });
}
