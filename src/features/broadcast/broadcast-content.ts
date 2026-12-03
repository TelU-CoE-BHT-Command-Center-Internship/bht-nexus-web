import type { JSONContent } from "@tiptap/react";

/**
 * Broadcast content model normalised from the editor document. Readiness check, email view and send
 * request read this one model. Its shape is limited to what is safe for email: paragraphs, two
 * heading styles, bold, italic, lists, http/https links and described images.
 */

export type BroadcastHeadingStyle = "subtitle" | "title";

export type BroadcastListStyle = "bulleted" | "numbered";

export type BroadcastLink = {
  href: string;
  /** A link whose address fails the check is not rendered as a link. */
  isValid: boolean;
};

export type BroadcastTextInline = {
  bold: boolean;
  italic: boolean;
  key: string;
  kind: "text";
  link?: BroadcastLink;
  text: string;
};

export type BroadcastBreakInline = { key: string; kind: "break" };

export type BroadcastInline = BroadcastBreakInline | BroadcastTextInline;

export type BroadcastListItem = {
  blocks: BroadcastBlock[];
  key: string;
};

export type BroadcastBlock =
  | { inlines: BroadcastInline[]; key: string; kind: "paragraph" }
  | {
      inlines: BroadcastInline[];
      key: string;
      kind: "heading";
      style: BroadcastHeadingStyle;
    }
  | {
      items: BroadcastListItem[];
      key: string;
      kind: "list";
      start: number;
      style: BroadcastListStyle;
    }
  | {
      align: BroadcastImageAlign;
      alt: string;
      imageId: string;
      key: string;
      kind: "image";
      /** Width in percent of the email content width. */
      width: number;
    };

export type BroadcastDocument = {
  blocks: BroadcastBlock[];
};

/** Name of the image node in the editor; images are referenced by local file ID. */
export const BROADCAST_IMAGE_NODE = "broadcastImage";

/**
 * Position of the image in the message. `left` and `right` let text flow beside it, like left or
 * right aligned images in a word processor.
 */
export type BroadcastImageAlign = "center" | "left" | "right";

/**
 * Width of the email content in `baseEmailLayout`: the 600 px card minus 32 px padding on each
 * side. Editor and email use the same width, so image sizes match.
 */
export const BROADCAST_EMAIL_CONTENT_WIDTH = 536;

/**
 * Largest image width in percent. An image with text beside it is limited to 60% so the text stays
 * readable.
 */
export const BROADCAST_IMAGE_WIDTH = {
  floatMax: 60,
  max: 100,
  min: 15,
} as const;

export const BROADCAST_IMAGE_SIZES = [
  { label: "Kecil", width: 33 },
  { label: "Sedang", width: 50 },
  { label: "Besar", width: 75 },
  { label: "Penuh", width: 100 },
] as const;

export function broadcastImageAlign(value: unknown): BroadcastImageAlign {
  return value === "left" || value === "right" ? value : "center";
}

export function clampBroadcastImageWidth(
  width: number,
  align: BroadcastImageAlign,
) {
  const max =
    align === "center"
      ? BROADCAST_IMAGE_WIDTH.max
      : BROADCAST_IMAGE_WIDTH.floatMax;
  if (!Number.isFinite(width)) return max;
  return Math.round(Math.min(max, Math.max(BROADCAST_IMAGE_WIDTH.min, width)));
}

/** Starting image width: its original size, but not wider than the email content. */
export function initialBroadcastImageWidth(naturalWidth: number) {
  return clampBroadcastImageWidth(
    (naturalWidth / BROADCAST_EMAIL_CONTENT_WIDTH) * 100,
    "center",
  );
}

/** Image width in email pixels, used for the `width` attribute in the email. */
export function broadcastImagePixelWidth(width: number) {
  return Math.round((BROADCAST_EMAIL_CONTENT_WIDTH * width) / 100);
}

/**
 * Editor heading levels for the two heading styles the writer sees. The email title itself uses the
 * subject, so the message body starts at level two.
 */
export const BROADCAST_HEADING_LEVELS = {
  subtitle: 3,
  title: 2,
} as const satisfies Record<BroadcastHeadingStyle, number>;

const BROADCAST_LINK_MAX_LENGTH = 2048;
const EXPLICIT_SCHEME = /^[a-z][a-z\d+.-]*:\/\//i;
const OPAQUE_SCHEME = /^(?:data|file|ftp|javascript|mailto|sms|tel|vbscript):/i;

/**
 * The one rule for broadcast link addresses: only http/https with a full host name and no
 * credentials in the address. Returns the normalised address or `null` when it cannot be used.
 */
export function parseBroadcastLinkUrl(value: string): string | null {
  if (!value || value.length > BROADCAST_LINK_MAX_LENGTH) return null;

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username || url.password) return null;

  const host = url.hostname;
  if (!host.includes(".") || host.startsWith(".") || host.endsWith(".")) {
    return null;
  }

  return url.href;
}

/**
 * Writer input may omit the scheme, for example `telkomuniversity.ac.id`. Such addresses get
 * `https://`, while other schemes like `javascript:` or `mailto:` stay rejected by the rule above.
 */
export function normalizeBroadcastLinkInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;

  const candidate =
    EXPLICIT_SCHEME.test(trimmed) || OPAQUE_SCHEME.test(trimmed)
      ? trimmed
      : `https://${trimmed.replace(/^\/+/, "")}`;

  return parseBroadcastLinkUrl(candidate);
}

function linkFrom(marks: JSONContent["marks"]): BroadcastLink | undefined {
  const mark = marks?.find((candidate) => candidate.type === "link");
  if (!mark) return undefined;

  const rawHref = typeof mark.attrs?.href === "string" ? mark.attrs.href : "";
  const href = parseBroadcastLinkUrl(rawHref);
  return href ? { href, isValid: true } : { href: rawHref, isValid: false };
}

function sameLink(first?: BroadcastLink, second?: BroadcastLink) {
  return first?.href === second?.href && first?.isValid === second?.isValid;
}

function inlinesFrom(nodes: JSONContent[] | undefined, key: string) {
  const inlines: BroadcastInline[] = [];

  for (const node of nodes ?? []) {
    if (node.type === "hardBreak") {
      inlines.push({ key: `${key}.${inlines.length}`, kind: "break" });
      continue;
    }
    if (node.type !== "text" || !node.text) continue;

    const bold = node.marks?.some((mark) => mark.type === "bold") ?? false;
    const italic = node.marks?.some((mark) => mark.type === "italic") ?? false;
    const link = linkFrom(node.marks);
    const previous = inlines.at(-1);

    if (
      previous?.kind === "text" &&
      previous.bold === bold &&
      previous.italic === italic &&
      sameLink(previous.link, link)
    ) {
      previous.text += node.text.replace(/\r?\n/g, " ");
      continue;
    }

    inlines.push({
      bold,
      italic,
      key: `${key}.${inlines.length}`,
      kind: "text",
      ...(link ? { link } : {}),
      text: node.text.replace(/\r?\n/g, " "),
    });
  }

  while (inlines[0]?.kind === "break") inlines.shift();
  while (inlines.at(-1)?.kind === "break") inlines.pop();
  return inlines;
}

function hasVisibleText(inlines: readonly BroadcastInline[]) {
  return inlines.some(
    (inline) => inline.kind === "text" && inline.text.trim() !== "",
  );
}

function blockFrom(node: JSONContent, key: string): BroadcastBlock | null {
  switch (node.type) {
    case "paragraph": {
      const inlines = inlinesFrom(node.content, key);
      return hasVisibleText(inlines)
        ? { inlines, key, kind: "paragraph" }
        : null;
    }
    case "heading": {
      const inlines = inlinesFrom(node.content, key);
      if (!hasVisibleText(inlines)) return null;
      const style: BroadcastHeadingStyle =
        node.attrs?.level === BROADCAST_HEADING_LEVELS.subtitle
          ? "subtitle"
          : "title";
      return { inlines, key, kind: "heading", style };
    }
    case "bulletList":
    case "orderedList": {
      const items = (node.content ?? [])
        .map((item, index) => ({
          blocks: blocksFrom(item.content, `${key}.${index}`),
          key: `${key}.${index}`,
        }))
        .filter((item) => item.blocks.length > 0);
      if (items.length === 0) return null;
      const start = Number(node.attrs?.start);
      return {
        items,
        key,
        kind: "list",
        start: Number.isInteger(start) && start > 0 ? start : 1,
        style: node.type === "orderedList" ? "numbered" : "bulleted",
      };
    }
    case BROADCAST_IMAGE_NODE: {
      const imageId = node.attrs?.imageId;
      if (typeof imageId !== "string" || !imageId) return null;
      const alt = typeof node.attrs?.alt === "string" ? node.attrs.alt : "";
      const align = broadcastImageAlign(node.attrs?.align);
      return {
        align,
        alt: alt.trim(),
        imageId,
        key,
        kind: "image",
        width: clampBroadcastImageWidth(Number(node.attrs?.width), align),
      };
    }
    default:
      return null;
  }
}

function blocksFrom(nodes: JSONContent[] | undefined, key: string) {
  const blocks: BroadcastBlock[] = [];
  (nodes ?? []).forEach((node, index) => {
    const block = blockFrom(node, `${key}.${index}`);
    if (block) blocks.push(block);
  });
  return blocks;
}

/**
 * Empty paragraphs, headings and list items are not normalised: the email does not show them, so
 * the email view on this page does not either.
 */
export function normalizeBroadcastDocument(
  content: JSONContent | null | undefined,
): BroadcastDocument {
  return { blocks: blocksFrom(content?.content, "b") };
}

export function broadcastEditorContent(
  document: BroadcastDocument,
): JSONContent {
  const inline = (value: BroadcastInline): JSONContent => {
    if (value.kind === "break") return { type: "hardBreak" };
    const marks: NonNullable<JSONContent["marks"]> = [];
    if (value.bold) marks.push({ type: "bold" });
    if (value.italic) marks.push({ type: "italic" });
    if (value.link?.isValid)
      marks.push({ type: "link", attrs: { href: value.link.href } });
    return {
      type: "text",
      text: value.text,
      ...(marks.length ? { marks } : {}),
    };
  };
  const block = (value: BroadcastBlock): JSONContent => {
    if (value.kind === "image")
      return {
        type: BROADCAST_IMAGE_NODE,
        attrs: {
          imageId: value.imageId,
          alt: value.alt,
          align: value.align,
          width: value.width,
        },
      };
    if (value.kind === "list")
      return {
        type: value.style === "numbered" ? "orderedList" : "bulletList",
        attrs: { start: value.start },
        content: value.items.map((item) => ({
          type: "listItem",
          content: item.blocks.map(block),
        })),
      };
    return {
      type: value.kind === "heading" ? "heading" : "paragraph",
      ...(value.kind === "heading"
        ? { attrs: { level: BROADCAST_HEADING_LEVELS[value.style] } }
        : {}),
      content: value.inlines.map(inline),
    };
  };
  return {
    type: "doc",
    content: document.blocks.length
      ? document.blocks.map(block)
      : [{ type: "paragraph" }],
  };
}

export function broadcastDocumentIsEmpty(document: BroadcastDocument) {
  return document.blocks.length === 0;
}

export function broadcastWordCount(document: BroadcastDocument) {
  const countBlocks = (blocks: readonly BroadcastBlock[]): number =>
    blocks.reduce((total, block) => {
      if (block.kind === "list") {
        return (
          total +
          block.items.reduce((sum, item) => sum + countBlocks(item.blocks), 0)
        );
      }
      if (block.kind === "image") return total;
      return (
        total +
        block.inlines.reduce(
          (sum, inline) =>
            inline.kind === "text"
              ? sum + inline.text.split(/\s+/).filter(Boolean).length
              : sum,
          0,
        )
      );
    }, 0);
  return countBlocks(document.blocks);
}

export type BroadcastDocumentSummary = {
  headings: number;
  images: { alt: string; imageId: string }[];
  invalidLinks: number;
  links: number;
  lists: number;
  paragraphs: number;
};

export function summarizeBroadcastDocument(
  document: BroadcastDocument,
): BroadcastDocumentSummary {
  const summary: BroadcastDocumentSummary = {
    headings: 0,
    images: [],
    invalidLinks: 0,
    links: 0,
    lists: 0,
    paragraphs: 0,
  };

  const countLinks = (inlines: readonly BroadcastInline[]) => {
    let previous: BroadcastLink | undefined;
    for (const inline of inlines) {
      const link = inline.kind === "text" ? inline.link : undefined;
      if (link && !sameLink(previous, link)) {
        if (link.isValid) summary.links += 1;
        else summary.invalidLinks += 1;
      }
      previous = link;
    }
  };

  const visit = (blocks: readonly BroadcastBlock[]) => {
    for (const block of blocks) {
      if (block.kind === "paragraph") {
        summary.paragraphs += 1;
        countLinks(block.inlines);
      } else if (block.kind === "heading") {
        summary.headings += 1;
        countLinks(block.inlines);
      } else if (block.kind === "list") {
        summary.lists += 1;
        for (const item of block.items) visit(item.blocks);
      } else {
        summary.images.push({ alt: block.alt, imageId: block.imageId });
      }
    }
  };

  visit(document.blocks);
  return summary;
}

/*
 * Markdown serialisation for storage and sending (agreed at the Week 12 meeting). Writers never see
 * this syntax. CommonMark with these limits so the render matches the email view:
 * - bold and italic are `<strong>` and `<em>` tags;
 * - a line break is a trailing backslash in paragraphs and `<br>` in headings;
 * - Markdown punctuation in writer text is escaped, so bare addresses do not become links;
 * - consecutive lists of the same kind use different markers so they do not merge;
 * - images are `<img>` tags with `width` and `data-align`.
 */

function escapeHtmlAttribute(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeMarkdownText(text: string) {
  return text
    .replace(/[\\`*_[\]<>~|#@]/g, "\\$&")
    .replace(/&(?=#?[a-z\d]+;)/gi, "\\&")
    .replace(/:\/\//g, "\\://")
    .replace(/\bwww\./gi, (match) => `${match.slice(0, 3)}\\.`);
}

function escapeLineStart(line: string) {
  return line
    .replace(/^[ \t]+/, "")
    .replace(/[ \t]+$/, "")
    .replace(/^([+=-])/, "\\$1")
    .replace(/^(\d{1,9})([.)])/, "$1\\$2");
}

function serializeTextRun(inline: BroadcastTextInline) {
  const escaped = escapeMarkdownText(inline.text);
  if (!inline.bold && !inline.italic) return escaped;

  const [, lead = "", core = "", trail = ""] =
    /^(\s*)([\s\S]*?)(\s*)$/.exec(escaped) ?? [];
  if (!core) return escaped;

  let wrapped = core;
  if (inline.italic) wrapped = `<em>${wrapped}</em>`;
  if (inline.bold) wrapped = `<strong>${wrapped}</strong>`;
  return `${lead}${wrapped}${trail}`;
}

function validHref(inline: BroadcastTextInline) {
  return inline.link?.isValid ? inline.link.href : undefined;
}

function serializeLine(runs: readonly BroadcastTextInline[]) {
  let output = "";
  let index = 0;

  while (index < runs.length) {
    const href = validHref(runs[index] as BroadcastTextInline);
    let end = index + 1;
    while (
      end < runs.length &&
      validHref(runs[end] as BroadcastTextInline) === href
    ) {
      end += 1;
    }

    const inner = runs.slice(index, end).map(serializeTextRun).join("");
    output += href ? `[${inner}](<${href}>)` : inner;
    index = end;
  }

  return output;
}

function serializeInlineLines(inlines: readonly BroadcastInline[]) {
  const lines: BroadcastTextInline[][] = [[]];
  for (const inline of inlines) {
    if (inline.kind === "break") lines.push([]);
    else lines.at(-1)?.push(inline);
  }
  return lines.map((line) => escapeLineStart(serializeLine(line)));
}

type ImageUrlResolver = (imageId: string) => string;

function serializeImage(
  block: Extract<BroadcastBlock, { kind: "image" }>,
  imageUrl: ImageUrlResolver,
) {
  const url = parseBroadcastLinkUrl(imageUrl(block.imageId));
  if (!url) {
    throw new Error(`Alamat gambar ${block.imageId} belum tersedia.`);
  }
  return `<img src="${escapeHtmlAttribute(url)}" alt="${escapeHtmlAttribute(block.alt)}" width="${broadcastImagePixelWidth(block.width)}" data-align="${block.align}">`;
}

/**
 * A tight list puts item content directly in the item. Following CommonMark, an item holds one text
 * block first and nested lists after it, and an image always stands alone. The email view uses the
 * same function, so spacing matches what is sent.
 */
export function broadcastListIsTight(
  block: Extract<BroadcastBlock, { kind: "list" }>,
) {
  return block.items.every(
    (item) =>
      (item.blocks[0]?.kind !== "image" || item.blocks.length === 1) &&
      item.blocks.every((child, index) => {
        if (index === 0) return true;
        if (child.kind !== "list") return false;
        /* A numbered list that does not start at 1 cannot interrupt a paragraph. */
        return child.style === "bulleted" || child.start === 1;
      }),
  );
}

function serializeList(
  block: Extract<BroadcastBlock, { kind: "list" }>,
  imageUrl: ImageUrlResolver,
  alternateMarker: boolean,
) {
  const tight = broadcastListIsTight(block);

  const items = block.items.map((item, index) => {
    const marker =
      block.style === "bulleted"
        ? alternateMarker
          ? "*"
          : "-"
        : `${block.start + index}${alternateMarker ? ")" : "."}`;
    const padding = " ".repeat(marker.length + 1);
    const content = serializeBlocks(
      item.blocks,
      imageUrl,
      tight ? "\n" : "\n\n",
    );
    return content
      .split("\n")
      .map((line, lineIndex) => {
        if (lineIndex === 0) return `${marker} ${line}`;
        return line ? `${padding}${line}` : line;
      })
      .join("\n");
  });

  return items.join(tight ? "\n" : "\n\n");
}

function serializeBlock(
  block: BroadcastBlock,
  imageUrl: ImageUrlResolver,
  alternateMarker: boolean,
) {
  switch (block.kind) {
    case "paragraph":
      return serializeInlineLines(block.inlines).join("\\\n");
    case "heading":
      return `${block.style === "title" ? "##" : "###"} ${serializeInlineLines(
        block.inlines,
      ).join("<br>")}`;
    case "list":
      return serializeList(block, imageUrl, alternateMarker);
    case "image":
      return serializeImage(block, imageUrl);
  }
}

function serializeBlocks(
  blocks: readonly BroadcastBlock[],
  imageUrl: ImageUrlResolver,
  separator: "\n" | "\n\n",
) {
  const output: string[] = [];
  let previous: BroadcastBlock | undefined;
  let alternateMarker = false;

  for (const block of blocks) {
    const followsSameList =
      block.kind === "list" &&
      previous?.kind === "list" &&
      previous.style === block.style;
    alternateMarker = followsSameList ? !alternateMarker : false;
    output.push(serializeBlock(block, imageUrl, alternateMarker));
    previous = block;
  }

  return output.join(separator);
}

/**
 * Builds Markdown from the broadcast content. `imageUrl` maps local image IDs to the public address
 * from the upload; an image that is not uploaded yet stops serialisation, because a local browser
 * address must never be sent.
 */
export function serializeBroadcastMarkdown(
  document: BroadcastDocument,
  imageUrl: ImageUrlResolver,
) {
  return serializeBlocks(document.blocks, imageUrl, "\n\n");
}
