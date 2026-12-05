import {
  NEXUS_ENGLISH_READY,
  NEXUS_ENGLISH_STATUS_ROUTE,
  NEXUS_ROUTES,
} from "@configs/routes";

export type NexusRouteDecision =
  | { kind: "pass" }
  | { kind: "rewrite"; to: string }
  | { kind: "redirect"; to: string };

type Language = "id" | "en";
type Params = Record<string, string>;

const pass: NexusRouteDecision = { kind: "pass" };
const split = (path: string) => path.split("/").filter(Boolean);

function match(pattern: string, segments: string[]): Params | undefined {
  const parts = split(pattern);
  if (parts.length !== segments.length) return undefined;
  const params: Params = {};
  for (const [i, part] of parts.entries()) {
    const segment = segments[i] as string;
    if (part.startsWith(":")) params[part.slice(1)] = segment;
    else if (part !== segment) return undefined;
  }
  return params;
}

function fill(pattern: string, params: Params) {
  return split(pattern)
    .map((part) => (part.startsWith(":") ? params[part.slice(1)] : part))
    .join("/");
}

/** Finds the row an address matches in one language and gives the same address in the other. */
function translate(from: Language, to: Language, segments: string[]) {
  for (const route of NEXUS_ROUTES) {
    const params = match(route[from], segments);
    if (params) return { route, address: fill(route[to], params) };
  }
  return undefined;
}

const join = (prefix: string, address: string) =>
  address ? `${prefix}/${address}` : prefix;

/**
 * Decides what the proxy does with a workspace address. Indonesian addresses (/nexus/...) are
 * rewritten to the shared page folder under /id; English addresses (/en/nexus/...) already are that
 * folder, except pages that are not finished in English, which lead to the status page.
 */
export function resolveNexusRoute(pathname: string): NexusRouteDecision {
  const segments = split(pathname);
  const [first, second, ...rest] = segments;

  if (first === "nexus") {
    const found = translate("id", "en", segments.slice(1));
    if (segments.length === 1) return { kind: "rewrite", to: "/id/nexus" };
    return found
      ? { kind: "rewrite", to: join("/id/nexus", found.address) }
      : pass;
  }

  if (second !== "nexus") return pass;

  if (first === "id") {
    // The Indonesian address has no /id prefix, so the prefixed form leads to it.
    if (rest.length === 0) return { kind: "redirect", to: "/nexus" };
    const found = translate("en", "id", rest);
    return found
      ? { kind: "redirect", to: join("/nexus", found.address) }
      : pass;
  }

  if (first === "en") {
    if (rest.length === 0) return pass;
    if (join("/en/nexus", rest.join("/")) === NEXUS_ENGLISH_STATUS_ROUTE)
      return pass;
    const found = translate("en", "en", rest);
    if (!found) return pass;
    return NEXUS_ENGLISH_READY.includes(rest[0] as string)
      ? pass
      : { kind: "redirect", to: NEXUS_ENGLISH_STATUS_ROUTE };
  }

  return pass;
}

/** True when an English workspace page is finished, for links that should not point at a status page. */
export const isEnglishReady = (slug: string) =>
  NEXUS_ENGLISH_READY.includes(slug);

/**
 * The same workspace page in the other language, for the language switch. An English page that is not
 * finished leads to the status page; an unknown address leads to the workspace entry.
 */
export function switchLocaleHref(pathname: string, target: Language): string {
  const segments = split(pathname);
  const current: Language = segments[0] === "en" ? "en" : "id";
  if (target === current) return pathname;
  const prefixed = segments[0] === "en" || segments[0] === "id";
  const rest = segments.slice(prefixed ? 2 : 1);

  if (target === "en") {
    if (rest.length === 0) return "/en/nexus";
    const found = translate("id", "en", rest);
    return found && isEnglishReady(found.address.split("/")[0] as string)
      ? join("/en/nexus", found.address)
      : NEXUS_ENGLISH_STATUS_ROUTE;
  }
  const found = translate("en", "id", rest);
  return found ? join("/nexus", found.address) : "/nexus";
}

/** Public workspace address of a page in one language, from the page's English folder name, e.g. "publications". */
export function workspaceHref(locale: Language, enAddress: string): string {
  if (locale === "en") return join("/en/nexus", enAddress);
  const found = translate("en", "id", split(enAddress));
  return found ? join("/nexus", found.address) : "/nexus";
}

/** Entry address of the workspace in one language. */
export const workspaceHome = (locale: Language) =>
  locale === "en" ? "/en/nexus" : "/nexus";
