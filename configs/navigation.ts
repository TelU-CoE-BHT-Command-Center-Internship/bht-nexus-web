// Structure of the workspace navigation. Words come from data/content/shell.json (by id and group);
// `address` is the page's English folder name in configs/routes.ts, `alsoActive` lists other
// addresses that keep the item highlighted.
export const NEXUS_NAVIGATION_GROUPS = [
  "main",
  "pipeline",
  "official",
  "administration",
] as const;

export const NEXUS_NAVIGATION = [
  { address: "dashboard", group: "main", icon: "dashboard", id: "dashboard" },
  {
    address: "monitoring",
    group: "main",
    icon: "monitoring",
    id: "monitoring",
  },
  { address: "broadcast", group: "main", icon: "broadcast", id: "broadcast" },
  { address: "content", group: "main", icon: "content", id: "content" },
  {
    address: "collection",
    group: "pipeline",
    icon: "search",
    id: "collection",
  },
  {
    address: "documents",
    alsoActive: ["ask-documents", "extraction"],
    group: "pipeline",
    icon: "documents",
    id: "documents",
  },
  { address: "reviews", group: "pipeline", icon: "reviews", id: "reviews" },
  {
    address: "publications",
    alsoActive: ["submit/publikasi"],
    group: "official",
    icon: "publications",
    id: "publications",
  },
  {
    address: "intellectual-property",
    alsoActive: ["submit/kekayaan-intelektual"],
    group: "official",
    icon: "intellectualProperty",
    id: "intellectual-property",
  },
  {
    address: "contracts",
    alsoActive: ["submit/kontrak-proposal"],
    group: "official",
    icon: "contracts",
    id: "contracts",
  },
  {
    address: "academic",
    alsoActive: ["submit/akademik"],
    group: "official",
    icon: "academic",
    id: "academic",
  },
  {
    address: "activities",
    alsoActive: ["submit/kegiatan"],
    group: "official",
    icon: "activities",
    id: "activities",
  },
  {
    address: "members",
    group: "administration",
    icon: "members",
    id: "members",
  },
  {
    address: "administration",
    alsoActive: [
      "administration/roles",
      "administration/access",
      "administration/denials",
    ],
    group: "administration",
    icon: "administration",
    id: "administration",
  },
] as const;

// Page that opens when nothing else is allowed, and the identity shown before the session loads.
export const NEXUS_BRAND = {
  institution: "Telkom University, Indonesia",
  name: "BHT Nexus",
  organization: "CoE Biomedical & Healthcare Technology",
} as const;
