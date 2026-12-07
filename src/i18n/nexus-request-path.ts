/** Header set by `proxy.ts` so layouts know the requested page. */
export const NEXUS_REQUEST_PATH_HEADER = "x-nexus-request-path";

const workspacePathPattern = /^\/(?:en\/)?nexus(?:[/?#]|$)/;
const signInPaths = new Set([
  "/nexus/sign-in",
  "/en/nexus/sign-in",
  "/nexus/masuk",
]);

/**
 * A return target after sign-in may only be a workspace page on this site. Other values (external
 * sites, `//host`, the sign-in page itself) are ignored so the sign-in link cannot be used to
 * redirect users.
 */
export function safeWorkspaceReturnPath(
  value: string | null | undefined,
): string | undefined {
  if (typeof value !== "string" || value === "") return undefined;
  if (!value.startsWith("/") || value.startsWith("//")) return undefined;
  if (value.includes("\\")) return undefined;
  if (!workspacePathPattern.test(value)) return undefined;
  const pathname = value.split(/[?#]/)[0] ?? value;
  if (signInPaths.has(pathname)) return undefined;
  return value;
}
