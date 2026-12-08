import { API_SERVER_BASE_URL as API_BASE_URL } from "@configs/api";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import {
  NEXUS_REQUEST_PATH_HEADER,
  safeWorkspaceReturnPath,
} from "@/i18n/nexus-request-path";
import type { NexusDataScope } from "@/lib/api-divisions";

/** Identity of the signed-in account, as the server answers it. */
export type NexusSessionUser = {
  email: string;
  image?: string;
  name: string;
  /** The account's `public_id` when the profile can be read; never the internal ID. */
  publicId?: string;
};

/**
 * Result of resolving the session on the server. `unavailable` and `rate-limited` mean the server
 * cannot answer yet, so the user must not be treated as signed out. `roles`, `permissions` and
 * `dataScope` are null when the server has not answered them yet.
 */
export type NexusServerSession =
  | { kind: "anonymous" }
  | { kind: "rate-limited" }
  | { kind: "unavailable" }
  | {
      dataScope: NexusDataScope | null;
      kind: "authenticated";
      permissions: readonly string[] | null;
      roles: readonly string[] | null;
      user: NexusSessionUser;
    };

type JsonResult = { body: unknown; status: number } | null;

/** One request per address and cookie within one server render. */
const fetchJson = cache(
  async (path: string, cookieHeader: string): Promise<JsonResult> => {
    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        cache: "no-store",
        headers: { Accept: "application/json", Cookie: cookieHeader },
      });
      const body: unknown = await response.json().catch(() => null);
      return { body, status: response.status };
    } catch {
      return null;
    }
  },
);

async function cookieHeader(): Promise<string> {
  return (await cookies())
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
}

function text(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
}

type ProfileData = {
  dataScope?: unknown;
  email?: unknown;
  image?: unknown;
  name?: unknown;
  permissions?: unknown;
  publicId?: unknown;
  roles?: unknown;
};

function profileData(result: JsonResult): ProfileData | null {
  const data = (result?.body as { data?: ProfileData } | null)?.data;
  return typeof data === "object" && data !== null ? data : null;
}

function rolesFrom(profile: ProfileData): readonly string[] | null {
  if (!Array.isArray(profile.roles)) return null;
  return profile.roles
    .map((role) => (role as { name?: unknown }).name)
    .filter((name): name is string => typeof name === "string");
}

function dataScopeFrom(profile: ProfileData): NexusDataScope | null {
  const scope = profile.dataScope as {
    division?: { code?: unknown; name?: unknown; publicId?: unknown } | null;
    kind?: unknown;
  } | null;
  if (typeof scope !== "object" || scope === null) return null;
  if (scope.kind === "all" || scope.kind === "member" || scope.kind === "none")
    return { kind: scope.kind };
  const division = scope.division;
  const publicId = text(division?.publicId);
  const name = text(division?.name);
  if (scope.kind !== "division" || !publicId || !name) return null;
  return {
    division: { code: text(division?.code) ?? null, name, publicId },
    kind: "division",
  };
}

function permissionsFrom(profile: ProfileData): readonly string[] | null {
  if (!Array.isArray(profile.permissions)) return null;
  return profile.permissions.filter(
    (name): name is string => typeof name === "string",
  );
}

function failureKind(result: JsonResult): NexusServerSession | null {
  if (result === null || result.status >= 500) return { kind: "unavailable" };
  if (result.status === 429) return { kind: "rate-limited" };
  if (result.status === 401) return { kind: "anonymous" };
  return null;
}

/**
 * The session is read from the account profile (`/profile/me`): one request answers identity, roles
 * and effective permissions. A server that has not opened the profile to ordinary accounts (403) is
 * still served through `/auth/me`, without role information.
 */
async function resolveFromSessionEndpoint(
  cookies: string,
): Promise<NexusServerSession> {
  const result = await fetchJson("/auth/me", cookies);
  const failure = failureKind(result);
  if (failure) return failure;

  // /auth/me is a better-auth-mounted route - it returns {session, user}
  // directly (or null without a session), not this app's envelope.
  const body = result?.body as {
    session?: unknown;
    user?: Record<string, unknown>;
  } | null;
  if (
    result?.status !== 200 ||
    body === null ||
    body === undefined ||
    body.session === undefined ||
    body.user === undefined
  ) {
    return { kind: "anonymous" };
  }

  const email = text(body.user.email) ?? "";
  return {
    dataScope: null,
    kind: "authenticated",
    permissions: null,
    roles: null,
    user: {
      email,
      image: text(body.user.image),
      name: text(body.user.name) ?? email,
    },
  };
}

export const getServerSession = cache(async (): Promise<NexusServerSession> => {
  const cookies = await cookieHeader();
  if (cookies === "") {
    return { kind: "anonymous" };
  }

  const result = await fetchJson("/profile/me", cookies);
  const failure = failureKind(result);
  if (failure) return failure;

  const profile = result?.status === 200 ? profileData(result) : null;
  if (profile === null) {
    return resolveFromSessionEndpoint(cookies);
  }

  const email = text(profile.email) ?? "";
  return {
    dataScope: dataScopeFrom(profile),
    kind: "authenticated",
    permissions: permissionsFrom(profile),
    roles: rolesFrom(profile),
    user: {
      email,
      image: text(profile.image),
      name: text(profile.name) ?? email,
      publicId: text(profile.publicId),
    },
  };
});

/**
 * The `data` of the server answer for the signed-in account, or `null` when the server refuses or
 * cannot be reached.
 */
export async function getServerData<T>(path: string): Promise<T | null> {
  const result = await fetchJson(path, await cookieHeader());
  if (result === null || result.status !== 200) return null;
  const data = (result.body as { data?: T } | null)?.data;
  return data ?? null;
}

/** The requested workspace page, when it is safe to use as a return target. */
export async function getRequestPath(): Promise<string | undefined> {
  return safeWorkspaceReturnPath(
    (await headers()).get(NEXUS_REQUEST_PATH_HEADER),
  );
}
