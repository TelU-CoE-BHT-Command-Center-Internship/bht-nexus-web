// Canonical workspace addresses use English slugs in both Indonesian (/nexus/<en>) and English
// (/en/nexus/<en>) views. Legacy Indonesian slugs redirect to their English counterparts.
export const NEXUS_ROUTES = [
  { id: "sign-in", en: "sign-in" },
  { id: "dashboard", en: "dashboard" },
  { id: "monitoring", en: "monitoring" },
  { id: "monitoring/:domain", en: "monitoring/:domain" },
  { id: "monitoring/:domain/:indicator", en: "monitoring/:domain/:indicator" },
  { id: "broadcast", en: "broadcast" },
  { id: "content", en: "content" },
  { id: "collection", en: "collection" },
  { id: "documents", en: "documents" },
  { id: "ask-documents", en: "ask-documents" },
  { id: "extraction", en: "extraction" },
  { id: "reviews", en: "reviews" },
  { id: "candidates", en: "candidates" },
  { id: "search", en: "search" },
  { id: "submit/:domain", en: "submit/:domain" },
  { id: "publications", en: "publications" },
  { id: "intellectual-property", en: "intellectual-property" },
  { id: "contracts", en: "contracts" },
  { id: "academic", en: "academic" },
  { id: "activities", en: "activities" },
  { id: "members", en: "members" },
  { id: "profile", en: "profile" },
  { id: "administration", en: "administration" },
  { id: "administration/access", en: "administration/access" },
  { id: "administration/denials", en: "administration/denials" },
  { id: "administration/roles", en: "administration/roles" },
] as const;

export const NEXUS_LEGACY_ROUTES: readonly { id: string; en: string }[] = [
  { id: "masuk", en: "sign-in" },
  { id: "konten", en: "content" },
  { id: "pengumpulan", en: "collection" },
  { id: "dokumen", en: "documents" },
  { id: "tanya-dokumen", en: "ask-documents" },
  { id: "ekstraksi", en: "extraction" },
  { id: "tinjauan", en: "reviews" },
  { id: "kandidat", en: "candidates" },
  { id: "pencarian", en: "search" },
  { id: "ajukan/:domain", en: "submit/:domain" },
  { id: "publikasi", en: "publications" },
  { id: "kekayaan-intelektual", en: "intellectual-property" },
  { id: "kontrak-proposal", en: "contracts" },
  { id: "akademik", en: "academic" },
  { id: "kegiatan", en: "activities" },
  { id: "anggota", en: "members" },
  { id: "profil", en: "profile" },
  { id: "administrasi", en: "administration" },
  { id: "administrasi/akses", en: "administration/access" },
  { id: "administrasi/audit", en: "administration/denials" },
  { id: "administrasi/peran", en: "administration/roles" },
];

export const NEXUS_LEGACY_MONITORING_DOMAINS: Record<string, string> = {
  akademik: "academic",
  bisnis: "business",
  finansial: "financial",
  inovasi: "innovation",
  "organisasi-coe": "coe-organization",
  "pengabdian-masyarakat": "community-service",
  "sumber-daya": "resources",
  riset: "research",
};

export const NEXUS_LEGACY_SUBMIT_DOMAINS: Record<string, string> = {
  akademik: "academic",
  kegiatan: "activity",
  "kekayaan-intelektual": "intellectual-property",
  "kontrak-proposal": "contract",
  publikasi: "publication",
};

// English pages that are finished, by their first address segment. Any other English workspace page
// leads to the status page until its words exist. Add a page here when its English words are in.
export const NEXUS_ENGLISH_READY: readonly string[] = [
  "sign-in",
  "dashboard",
  "broadcast",
  "content",
  "collection",
  "search",
  "documents",
  "ask-documents",
  "extraction",
  "reviews",
  "candidates",
  "publications",
  "intellectual-property",
  "contracts",
  "academic",
  "activities",
  "submit",
  "profile",
  "members",
  "administration",
  "monitoring",
];

export const NEXUS_ENGLISH_STATUS_ROUTE = "/en/nexus/coming-soon";
