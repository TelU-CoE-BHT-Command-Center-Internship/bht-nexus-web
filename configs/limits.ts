// Limits, sizes and timings of the web. Change values here, not in components.

export const ADMINISTRATION_PAGE_SIZE = 6;

// In minutes
export const AUDIT_DEFAULT_WINDOW = "60";

export const AUDIT_REVIEW_DETAIL_CONCURRENCY = 4;
export const AUDIT_REVIEW_DEFAULT_PAGE_SIZE = "5";
export const AUDIT_REVIEW_PAGE_SIZES = ["5", "10", "20", "50", "100"] as const;

// In characters
export const AUDIT_REVIEW_REASON_MIN_LENGTH = 8;
export const AUDIT_REVIEW_REASON_MAX_LENGTH = 320;
export const AUDIT_REVIEW_NOTE_MAX_LENGTH = 600;

// In bytes
export const BROADCAST_IMAGE_MAX_BYTES = 1024 * 1024;

export const BROADCAST_MEMBER_LIST_LIMIT = 6;

// In characters
export const BROADCAST_SUBJECT_MAX_LENGTH = 150;
export const BROADCAST_IMAGE_ALT_MAX_LENGTH = 250;

// Width in px matching baseEmailLayout card inner width
export const BROADCAST_EMAIL_CONTENT_WIDTH = 536;

export const BROADCAST_DELIVERY_PAGE_SIZE = 50;
export const BROADCAST_HISTORY_LIMIT = 50;

// In pixels
export const AVATAR_OUTPUT_SIZE = 768;

// The original photo kept with a member is scaled from this longest side, in pixels, until its text form fits the characters below: with the cropped photo the request must stay under the server's 1 MB limit
export const MEMBER_ORIGINAL_EDGE = 1280;
export const MEMBER_ORIGINAL_MAX_CHARS = 500_000;

// In pixels
export const MAX_WORKING_CANVAS_EDGE = 4096;

// Pembesaran terbesar penyunting avatar
export const AVATAR_MAX_ZOOM = 4;

// In bytes
export const MAX_PROFILE_PHOTO_BYTES = 2 * 1024 * 1024;

export const MEMBERS_PAGE_SIZE = 6;

export const MONITORING_GAP_LIMIT = 5;
export const MONITORING_EVALUATION_PERIOD = "2026";

// In milliseconds
export const COUNT_UP_DURATION_MS = 900;

// In milliseconds
export const OFFICIAL_RECORDS_CACHE_TTL_MS = 60_000;

// In milliseconds
export const RAG_EXTRACTION_POLL_MS = 5000;

// How often the broadcast history is read again while a delivery is pending
export const BROADCAST_PENDING_POLL_MS = 5000;

// In milliseconds
export const WORKER_NOTICE_VISIBLE_MS = 6000;

// Largest page the server returns for a list
export const MAX_PAGE_SIZE = 100;

/** The server refuses a longer document title. */
export const DOCUMENT_TITLE_MAX_LENGTH = 255;

// In bytes
export const DOCUMENT_UPLOAD_LIMIT_BYTES = 50 * 1024 * 1024;

// In bytes: the server accepts less for plain text (TXT, MD)
export const TEXT_UPLOAD_LIMIT_BYTES = 10 * 1024 * 1024;

// In milliseconds: how long a screen-reader announcement stays on the page
export const ANNOUNCEMENT_VISIBLE_MS = 4500;

// In milliseconds: how often the document index list refreshes while it is indexing
export const DOCUMENT_INDEX_REFRESH_MS = 5000;

// In characters
export const ROLE_LABEL_MAX_LENGTH = 60;

// In characters
export const ROLE_DESCRIPTION_MAX_LENGTH = 200;

// Earliest publication year accepted in a metadata form
export const EARLIEST_RECORD_YEAR = 1900;

export const COLLECTION_DEFAULT_PAGE_SIZE = "10";
export const COLLECTION_PAGE_SIZES = ["10", "20", "50"] as const;

// In milliseconds: collection job polling delays
export const COLLECTION_POLL_RUNNING_MS = 5000;
export const COLLECTION_POLL_IDLE_MS = 15_000;
export const COLLECTION_POLL_RETRY_MS = 30_000;

// In pixels: pointer travel before a domain-bar press turns into a horizontal drag
export const MONITORING_DOMAIN_DRAG_THRESHOLD_PX = 4;

export const MONITORING_UPDATES_DEFAULT_PAGE_SIZE = "5";
export const MONITORING_UPDATES_PAGE_SIZES = ["5", "10", "20"] as const;

export const MONITORING_INDICATOR_DEFAULT_PAGE_SIZE = "10";
export const MONITORING_INDICATOR_PAGE_SIZES = ["10", "20", "50"] as const;

// Evaluation period and record correction year bounds
export const MONITORING_CORRECTION_MIN_YEAR = 2000;
export const MONITORING_PERIOD_MAX_YEAR = 2100;

// In milliseconds: how long a monitoring confirmation toast stays visible
export const MONITORING_TOAST_VISIBLE_MS = 7000;

export const DASHBOARD_INITIAL_ACTIVITY_COUNT = 5;

// In milliseconds: delay before revoking temporary export object URLs
export const EXPORT_BLOB_REVOKE_MS = 30_000;

export const RAG_LIBRARY_DEFAULT_PAGE_SIZE = "10";
export const RAG_LIBRARY_PAGE_SIZES = ["10", "20", "50"] as const;
