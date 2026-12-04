import {
  BROADCAST_IMAGE_ALT_MAX_LENGTH,
  BROADCAST_IMAGE_MAX_BYTES,
  BROADCAST_SUBJECT_MAX_LENGTH,
} from "@configs/limits";
import type { JSONContent } from "@tiptap/react";
import {
  type BroadcastDocument,
  broadcastDocumentIsEmpty,
  summarizeBroadcastDocument,
} from "@/features/broadcast/broadcast-content";
import type { BroadcastText } from "@/features/broadcast/broadcast-text";
import type {
  NexusMemberRecord,
  NexusMemberStatus,
} from "@/features/members/members-content";
import { nexusValidEmail } from "@/features/members/members-model";
import { fill } from "@/i18n/fill";
import { INTL_LOCALE, type Locale } from "@/i18n/locales";

export { BROADCAST_IMAGE_ALT_MAX_LENGTH, BROADCAST_SUBJECT_MAX_LENGTH };

/**
 * Image type and size follow the upload rules of `bht-nexus-server` (`FILE_TYPE_LIMITS_MB`: png,
 * jpg and jpeg, at most 1 MB). Both also display in most email apps.
 */
export const BROADCAST_IMAGE_TYPES = [
  { extensions: ["jpg", "jpeg"], label: "JPG", mimeType: "image/jpeg" },
  { extensions: ["png"], label: "PNG", mimeType: "image/png" },
] as const;

export const BROADCAST_IMAGE_ACCEPT = BROADCAST_IMAGE_TYPES.map(
  (type) => type.mimeType,
).join(",");

/** The only recipient mode agreed at the Week 12 meeting. */
export type BroadcastRecipientMode = "ACTIVE_MEMBERS_WITH_EMAIL";

export type BroadcastLocalImage = {
  file?: File;
  height: number;
  id: string;
  name: string;
  objectUrl: string;
  size: number;
  width: number;
};

export type BroadcastImageRegistry = Readonly<
  Record<string, BroadcastLocalImage>
>;

/**
 * One broadcast draft. The editor document, local images and title are the single source for
 * validation, the email view, the change state and the send request.
 */
export type BroadcastDraft = {
  content: JSONContent | null;
  images: BroadcastImageRegistry;
  recipientMode: BroadcastRecipientMode;
  subject: string;
};

export function createEmptyBroadcastDraft(): BroadcastDraft {
  return {
    content: null,
    images: {},
    recipientMode: "ACTIVE_MEMBERS_WITH_EMAIL",
    subject: "",
  };
}

export function broadcastDraftIsDirty(
  draft: BroadcastDraft,
  document: BroadcastDocument,
) {
  return draft.subject.trim() !== "" || !broadcastDocumentIsEmpty(document);
}

export function createBroadcastImageId() {
  return `broadcast-image-${crypto.randomUUID()}`;
}

/**
 * Makes sure the file can really be read as an image before it is used. The temporary address is
 * revoked again if reading fails.
 */
export async function loadBroadcastImage(
  file: File,
): Promise<BroadcastLocalImage | null> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const element = new window.Image();
    element.src = objectUrl;
    await element.decode();
    return {
      file,
      height: element.naturalHeight,
      id: createBroadcastImageId(),
      name: file.name,
      objectUrl,
      size: file.size,
      width: element.naturalWidth,
    };
  } catch {
    URL.revokeObjectURL(objectUrl);
    return null;
  }
}

export function revokeBroadcastImages(images: BroadcastImageRegistry) {
  for (const image of Object.values(images)) {
    if (image.objectUrl.startsWith("blob:"))
      URL.revokeObjectURL(image.objectUrl);
  }
}

export function formatBroadcastFileSize(
  bytes: number,
  locale: Locale,
  text: BroadcastText,
) {
  const intl = INTL_LOCALE[locale];
  if (bytes < 1024 * 1024) {
    return fill(text.model.unitKB, {
      value: Math.max(1, Math.round(bytes / 1024)).toLocaleString(intl),
    });
  }
  return fill(text.model.unitMB, {
    value: (bytes / (1024 * 1024)).toLocaleString(intl, {
      maximumFractionDigits: 1,
    }),
  });
}

/**
 * File check before an image is shown. The type is matched from MIME and extension together because
 * the server rejects by file name extension.
 */
export function validateBroadcastImageFile(
  file: File,
  locale: Locale,
  text: BroadcastText,
): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase();
  const type = BROADCAST_IMAGE_TYPES.find(
    (candidate) => candidate.mimeType === file.type,
  );
  const extensionMatches = type?.extensions.some(
    (candidate) => candidate === extension,
  );

  if (!type || !extensionMatches) {
    return text.model.imageInvalidType;
  }
  if (file.size === 0) {
    return text.model.imageEmptyFile;
  }
  if (file.size > BROADCAST_IMAGE_MAX_BYTES) {
    return fill(text.model.imageTooLarge, {
      size: formatBroadcastFileSize(file.size, locale, text),
    });
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Penerima                                                            */
/* ------------------------------------------------------------------ */

export type BroadcastRecipientMember = {
  email?: string;
  memberId: string;
  name: string;
  status: NexusMemberStatus;
};

export type BroadcastRecipientSummary = {
  activeMembers: number;
  /** Unique addresses that will each receive one email. */
  addresses: readonly string[];
  eligibleMembers: readonly BroadcastRecipientMember[];
  /** Members on leave or inactive do not receive broadcasts. */
  excludedMembers: readonly BroadcastRecipientMember[];
  members: number;
  missingEmailMembers: readonly BroadcastRecipientMember[];
};

/**
 * A member's broadcast address: the institutional email if valid, then the alternative email. The
 * sign-in email is not used because Account and Member are different identities.
 */
export function broadcastMemberEmail(member: NexusMemberRecord) {
  const candidates = [
    member.contact.institutionalEmail,
    member.contact.alternateEmail,
  ];
  return candidates
    .map((candidate) => candidate?.trim())
    .find((candidate): candidate is string =>
      Boolean(candidate && nexusValidEmail(candidate)),
    );
}

export function summarizeBroadcastRecipients(
  members: readonly NexusMemberRecord[],
): BroadcastRecipientSummary {
  const eligibleMembers: BroadcastRecipientMember[] = [];
  const excludedMembers: BroadcastRecipientMember[] = [];
  const missingEmailMembers: BroadcastRecipientMember[] = [];
  const addresses = new Set<string>();

  for (const member of members) {
    const status = member.membership.status;
    const email = broadcastMemberEmail(member);
    const recipient: BroadcastRecipientMember = {
      ...(email ? { email } : {}),
      memberId: member.id,
      name: member.name,
      status,
    };

    if (status !== "active") {
      excludedMembers.push(recipient);
    } else if (!email) {
      missingEmailMembers.push(recipient);
    } else {
      eligibleMembers.push(recipient);
      addresses.add(email.toLowerCase());
    }
  }

  return {
    activeMembers: eligibleMembers.length + missingEmailMembers.length,
    addresses: [...addresses],
    eligibleMembers,
    excludedMembers,
    members: members.length,
    missingEmailMembers,
  };
}

/* ------------------------------------------------------------------ */
/* Kesiapan                                                            */
/* ------------------------------------------------------------------ */

export type BroadcastCheckId =
  | "content"
  | "images"
  | "links"
  | "recipients"
  | "subject";

/**
 * `pending` means the part is not done yet, `problem` means an input needs fixing. Both hold back
 * the review.
 */
export type BroadcastCheckStatus = "complete" | "pending" | "problem";

export type BroadcastCheck = {
  detail: string;
  id: BroadcastCheckId;
  label: string;
  status: BroadcastCheckStatus;
};

export type BroadcastReadiness = {
  checks: readonly BroadcastCheck[];
  completeCount: number;
  isReady: boolean;
};

function countLabel(
  count: number,
  unit: string,
  locale: Locale,
  text: BroadcastText,
) {
  return fill(text.model.countWithUnit, {
    count: count.toLocaleString(INTL_LOCALE[locale]),
    unit,
  });
}

export function broadcastContentOverview(
  document: BroadcastDocument,
  locale: Locale,
  text: BroadcastText,
) {
  const summary = summarizeBroadcastDocument(document);
  const { units } = text.model;
  return [
    summary.paragraphs
      ? countLabel(summary.paragraphs, units.paragraph, locale, text)
      : null,
    summary.headings
      ? countLabel(summary.headings, units.heading, locale, text)
      : null,
    summary.lists ? countLabel(summary.lists, units.list, locale, text) : null,
    summary.links ? countLabel(summary.links, units.link, locale, text) : null,
    summary.images.length
      ? countLabel(summary.images.length, units.image, locale, text)
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Each item only states what this page really knows. Send readiness on the email service side is
 * not included.
 */
export function evaluateBroadcastReadiness({
  document,
  images,
  locale,
  recipients,
  subject,
  text,
}: {
  document: BroadcastDocument;
  images: BroadcastImageRegistry;
  locale: Locale;
  recipients: BroadcastRecipientSummary;
  subject: string;
  text: BroadcastText;
}): BroadcastReadiness {
  const summary = summarizeBroadcastDocument(document);
  const subjectLength = subject.trim().length;
  const missingImages = summary.images.filter(
    (image) => !images[image.imageId],
  ).length;
  const imagesWithoutAlt = summary.images.filter((image) => !image.alt).length;
  const { checks: copy } = text.model;
  const intl = INTL_LOCALE[locale];

  const checks: BroadcastCheck[] = [
    subjectLength === 0
      ? {
          detail: copy.subjectEmptyDetail,
          id: "subject",
          label: copy.subjectEmptyTitle,
          status: "pending",
        }
      : subjectLength > BROADCAST_SUBJECT_MAX_LENGTH
        ? {
            detail: fill(copy.subjectTooLongDetail, {
              current: subjectLength.toLocaleString(intl),
              max: BROADCAST_SUBJECT_MAX_LENGTH.toLocaleString(intl),
            }),
            id: "subject",
            label: copy.subjectTooLongTitle,
            status: "problem",
          }
        : {
            detail: fill(copy.subjectOkDetail, {
              current: subjectLength.toLocaleString(intl),
              max: BROADCAST_SUBJECT_MAX_LENGTH.toLocaleString(intl),
            }),
            id: "subject",
            label: copy.subjectOkTitle,
            status: "complete",
          },
    broadcastDocumentIsEmpty(document)
      ? {
          detail: copy.contentEmptyDetail,
          id: "content",
          label: copy.contentEmptyTitle,
          status: "pending",
        }
      : {
          detail: broadcastContentOverview(document, locale, text),
          id: "content",
          label: copy.contentOkTitle,
          status: "complete",
        },
    summary.invalidLinks > 0
      ? {
          detail: copy.linksProblemDetail,
          id: "links",
          label: fill(copy.linksProblemTitle, {
            count: summary.invalidLinks.toLocaleString(intl),
          }),
          status: "problem",
        }
      : {
          detail:
            summary.links > 0
              ? fill(copy.linksOkDetail, {
                  count: summary.links.toLocaleString(intl),
                })
              : copy.linksNoneDetail,
          id: "links",
          label: copy.linksOkTitle,
          status: "complete",
        },
    missingImages > 0
      ? {
          detail: copy.imagesMissingDetail,
          id: "images",
          label: fill(copy.imagesMissingTitle, {
            count: missingImages.toLocaleString(intl),
          }),
          status: "problem",
        }
      : imagesWithoutAlt > 0
        ? {
            detail: copy.imagesAltMissingDetail,
            id: "images",
            label: fill(copy.imagesAltMissingTitle, {
              count: imagesWithoutAlt.toLocaleString(intl),
            }),
            status: "problem",
          }
        : {
            detail:
              summary.images.length > 0
                ? fill(copy.imagesOkDetail, {
                    count: summary.images.length.toLocaleString(intl),
                  })
                : copy.imagesOptionalDetail,
            id: "images",
            label: copy.imagesOkTitle,
            status: "complete",
          },
    recipients.addresses.length > 0
      ? {
          detail: copy.recipientsOkDetail,
          id: "recipients",
          label: fill(copy.recipientsOkTitle, {
            count: recipients.addresses.length.toLocaleString(intl),
          }),
          status: "complete",
        }
      : {
          detail: copy.recipientsEmptyDetail,
          id: "recipients",
          label: copy.recipientsEmptyTitle,
          status: "problem",
        },
  ];

  const completeCount = checks.filter(
    (check) => check.status === "complete",
  ).length;
  return {
    checks,
    completeCount,
    isReady: completeCount === checks.length,
  };
}
