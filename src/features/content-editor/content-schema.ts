import fieldLabels from "@data/content/content-editor-fields.json";
import { fill } from "@/i18n/fill";
import type { Locale } from "@/i18n/locales";
import type { ContentJsonDocument, ContentJsonValue } from "@/lib/api-content";
import type { ContentEditorText } from "./content-editor-text";

const IMAGE_KEY_PATTERN = /^[a-z0-9-]+\.(png|jpe?g|webp|svg)$/;
const IMAGE_FIELD_NAMES = new Set([
  "backdrop",
  "image",
  "portrait",
  "poster",
  "previewImage",
]);

/** Plain texts the landing page may leave empty. Every other one is a key, an address or a name. */
const OPTIONAL_TEXT_FIELD_NAMES = new Set([
  "brokenLink",
  "linkedin",
  "no",
  "scholar",
  "sinta",
]);

/** Images uploaded in this editor. The server adds the random part, so other names are assets. */
export function isUploadedImage(value: string): boolean {
  return /^[a-z0-9-]+-[0-9a-f]{8}\.webp$/.test(value);
}

export type BilingualText = {
  en: string;
  id: string;
};

export function isRecord(
  value: ContentJsonValue | ContentJsonDocument,
): value is Record<string, ContentJsonValue> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isBilingualText(
  value: ContentJsonValue,
): value is BilingualText {
  if (!isRecord(value)) return false;
  const keys = Object.keys(value);
  return (
    keys.length === 2 &&
    typeof value.id === "string" &&
    typeof value.en === "string"
  );
}

export function isImageField(fieldName: string): boolean {
  return IMAGE_FIELD_NAMES.has(fieldName);
}

/** What a block of type `projects` may show; the landing page refuses any other. */
const PROJECT_SOURCES = ["research", "community", "news"];

export const LAYOUT_ENUM_OPTIONS: Record<string, readonly string[]> = {
  layout: ["carousel", "grid"],
  source: PROJECT_SOURCES,
  tone: ["dark"],
  type: [
    "hero",
    "about",
    "gallery",
    "projects",
    "partners",
    "members",
    "contact",
  ],
};

const indonesianFieldLabels: Record<string, string> = fieldLabels;

/** The name of a content field. The files use English keys, so the Indonesian page looks its name up. */
export function formatFieldLabel(key: string, locale: Locale): string {
  if (locale === "id" && indonesianFieldLabels[key]) {
    return indonesianFieldLabels[key];
  }
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/^\w/, (ch) => ch.toUpperCase());
}

/** A layout block after its type changed, with only the fields the landing page accepts for it. */
export function layoutBlockOfType(
  block: Record<string, ContentJsonValue>,
  type: ContentJsonValue,
): Record<string, ContentJsonValue> {
  const { layout, source, ...rest } = block;
  const next = { ...rest, type };
  if (type === "projects") {
    return {
      ...next,
      source:
        typeof source === "string" && PROJECT_SOURCES.includes(source)
          ? source
          : PROJECT_SOURCES[0],
      ...(layout === undefined ? {} : { layout }),
    };
  }
  if (type === "gallery") {
    return {
      ...next,
      source: "training",
      ...(layout === undefined ? {} : { layout }),
    };
  }
  return next;
}

/** Clones an existing item with cleared string leaves so newly added items keep valid schema shape. */
export function cloneBlankItem(template: ContentJsonValue): ContentJsonValue {
  if (typeof template === "string") return "";
  if (typeof template === "number") return 0;
  if (typeof template === "boolean") return false;
  if (template === null) return null;
  if (Array.isArray(template)) {
    return template.length > 0 ? [cloneBlankItem(template[0])] : [];
  }
  const clone: Record<string, ContentJsonValue> = {};
  for (const [k, v] of Object.entries(template)) {
    clone[k] = cloneBlankItem(v);
  }
  return clone;
}

export function validateContentDocument(
  fileKey: string,
  value: ContentJsonValue,
  text: ContentEditorText,
  path = fileKey,
  fieldName = "",
): string[] {
  const errors: string[] = [];
  const allowEmptyCell =
    fileKey === "member-profiles" && path.includes(".rows[");

  if (isBilingualText(value)) {
    if (!allowEmptyCell && (!value.id.trim() || !value.en.trim())) {
      errors.push(fill(text.emptyBilingualText, { path }));
    }
    return errors;
  }

  if (typeof value === "string") {
    if (isImageField(fieldName)) {
      if (!IMAGE_KEY_PATTERN.test(value)) {
        errors.push(fill(text.invalidImageKey, { path }));
      }
    } else if (!value.trim() && !OPTIONAL_TEXT_FIELD_NAMES.has(fieldName)) {
      errors.push(fill(text.emptyText, { path }));
    }
    return errors;
  }

  if (Array.isArray(value)) {
    const requireNonEmpty =
      path !== `${fileKey}.nav` && !path.endsWith(".tables");
    if (requireNonEmpty && value.length === 0) {
      errors.push(fill(text.emptyArrayError, { path }));
    }
    value.forEach((item, index) => {
      errors.push(
        ...validateContentDocument(
          fileKey,
          item,
          text,
          `${path}[${index}]`,
          fieldName,
        ),
      );
    });
    return errors;
  }

  if (isRecord(value)) {
    for (const [key, child] of Object.entries(value)) {
      errors.push(
        ...validateContentDocument(fileKey, child, text, `${path}.${key}`, key),
      );
    }
  }
  return errors;
}
