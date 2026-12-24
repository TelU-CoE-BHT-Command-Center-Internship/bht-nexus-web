import {
  NEXUS_ENGLISH_READY,
  NEXUS_ENGLISH_STATUS_ROUTE,
  NEXUS_LEGACY_MONITORING_DOMAINS,
  NEXUS_LEGACY_ROUTES,
  NEXUS_LEGACY_SUBMIT_DOMAINS,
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

/** Finds the row an address matches and translates legacy or parameterized slugs to canonical English. */
function translate(
  table: readonly { id: string; en: string }[],
  from: Language,
  to: Language,
  segments: string[],
) {
  for (const route of table) {
    const params = match(route[from], segments);
    if (!params) continue;
    if (params.domain) {
      if (route[to].startsWith("monitoring/")) {
        params.domain =
          NEXUS_LEGACY_MONITORING_DOMAINS[params.domain] ?? params.domain;
      } else if (route[to].startsWith("submit/")) {
        params.domain =
          NEXUS_LEGACY_SUBMIT_DOMAINS[params.domain] ?? params.domain;
      }
    }
    return { route, address: fill(route[to], params) };
  }
  return undefined;
}

function canonicalAddress(segments: string[]): {
  address: string;
  changed: boolean;
} {
  const legacy = translate(NEXUS_LEGACY_ROUTES, "id", "en", segments);
  if (legacy) {
    return { address: legacy.address, changed: true };
  }
  const canonical = translate(NEXUS_ROUTES, "en", "en", segments);
  if (canonical) {
    const original = segments.join("/");
    return {
      address: canonical.address,
      changed: canonical.address !== original,
    };
  }
  return { address: segments.join("/"), changed: false };
}

const join = (prefix: string, address: string) =>
  address ? `${prefix}/${address}` : prefix;

/**
 * Decides what the proxy does with a workspace address. Both Indonesian (/nexus/...) and English
 * (/en/nexus/...) addresses use English slugs; legacy Indonesian paths redirect to their English
 * equivalents.
 */
export function resolveNexusRoute(pathname: string): NexusRouteDecision {
  const segments = split(pathname);
  const [first, second, ...rest] = segments;

  if (first === "nexus") {
    if (segments.length === 1) return { kind: "rewrite", to: "/id/nexus" };
    const sub = segments.slice(1);
    const { address, changed } = canonicalAddress(sub);
    if (changed) {
      return { kind: "redirect", to: join("/nexus", address) };
    }
    // An unknown address is rewritten as well, so the workspace shows its own "not found" page.
    return { kind: "rewrite", to: join("/id/nexus", address) };
  }

  if (second !== "nexus") return pass;

  if (first === "id") {
    if (rest.length === 0) return { kind: "redirect", to: "/nexus" };
    const { address } = canonicalAddress(rest);
    return { kind: "redirect", to: join("/nexus", address) };
  }

  if (first === "en") {
    if (rest.length === 0) return pass;
    if (join("/en/nexus", rest.join("/")) === NEXUS_ENGLISH_STATUS_ROUTE)
      return pass;
    const { address, changed } = canonicalAddress(rest);
    if (changed) {
      return { kind: "redirect", to: join("/en/nexus", address) };
    }
    const found = translate(NEXUS_ROUTES, "en", "en", rest);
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
 * The same workspace page in the other language, for the language switch. A query or hash, such as
 * the open record, is kept.
 */
export function switchLocaleHref(href: string, target: Language): string {
  const suffixStart = href.search(/[?#]/);
  if (suffixStart >= 0) {
    return `${switchLocaleHref(href.slice(0, suffixStart), target)}${href.slice(suffixStart)}`;
  }
  const pathname = href;
  const segments = split(pathname);
  const current: Language = segments[0] === "en" ? "en" : "id";
  if (target === current) return pathname;
  const prefixed = segments[0] === "en" || segments[0] === "id";
  const rest = segments.slice(prefixed ? 2 : 1);

  if (target === "en") {
    if (rest.length === 0) return "/en/nexus";
    const { address } = canonicalAddress(rest);
    const found = translate(NEXUS_ROUTES, "en", "en", split(address));
    return found && isEnglishReady(found.address.split("/")[0] as string)
      ? join("/en/nexus", found.address)
      : NEXUS_ENGLISH_STATUS_ROUTE;
  }
  if (rest.length === 0) return "/nexus";
  const { address } = canonicalAddress(rest);
  const found = translate(NEXUS_ROUTES, "en", "id", split(address));
  return found ? join("/nexus", found.address) : "/nexus";
}

/** Public workspace address of a page in one language, from the page's English folder name, e.g. "publications". */
export function workspaceHref(locale: Language, enAddress: string): string {
  const { address } = canonicalAddress(split(enAddress));
  if (locale === "en") return join("/en/nexus", address);
  return join("/nexus", address);
}

/** Entry address of the workspace in one language. */
export const workspaceHome = (locale: Language) =>
  locale === "en" ? "/en/nexus" : "/nexus";
