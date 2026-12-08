// Checks sidebar menus and first-screen routing for every approved system role. Run: npm run check:roles
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const load = (file, requires = {}) => {
  const js = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: {
      esModuleInterop: true,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(js, {
    module,
    exports: module.exports,
    require: (name) => requires[name],
  });
  return module.exports;
};

const routesConfig = load("configs/routes.ts");
const navConfig = load("configs/navigation.ts");
const rolesConfig = load("configs/roles.ts");
const systemRoles = JSON.parse(readFileSync("data/system_roles.json", "utf8"));
const locales = load("src/i18n/locales.ts");
const nexusRoutes = load("src/i18n/nexus-routes.ts", {
  "@configs/routes": routesConfig,
});
const workspaceAccess = load("src/components/shell/workspace-access.ts", {
  "@configs/roles": rolesConfig,
  "@data/system_roles.json": systemRoles,
});

const emptyLabels = new Proxy({}, { get: () => "" });
const shellTextStub = {
  shellText: () =>
    new Proxy(
      { groups: emptyLabels, navigation: emptyLabels, support: emptyLabels },
      { get: (target, key) => (key in target ? target[key] : "") },
    ),
};

const shellContent = load("src/components/shell/dashboard-shell-content.ts", {
  "@configs/navigation": navConfig,
  "@/shared/content/coe-bht": { COE_BHT_LINKS: { email: "", whatsapp: "" } },
  "@/components/shell/shell-text": shellTextStub,
  "@/components/shell/workspace-access": workspaceAccess,
  "@/shared/official-records/monitoring-evaluation": {
    nexusMonitoringRoutes: [],
  },
  "@/i18n/fill": { fill: (value) => value },
  "@/i18n/locales": locales,
  "@/i18n/nexus-routes": nexusRoutes,
});

const expectedRoles = {
  admin: {
    firstEn: "/en/nexus/administration",
    firstId: "/nexus/administration",
    menu: ["members", "administration"],
  },
  auditor: {
    firstEn: "/en/nexus/reviews",
    firstId: "/nexus/reviews",
    menu: [
      "dashboard",
      "monitoring",
      "collection",
      "documents",
      "reviews",
      "publications",
      "intellectual-property",
      "contracts",
      "academic",
      "activities",
      "members",
    ],
  },
  cluster_head: {
    firstEn: "/en/nexus/reviews",
    firstId: "/nexus/reviews",
    menu: [
      "dashboard",
      "monitoring",
      "reviews",
      "publications",
      "intellectual-property",
      "contracts",
      "academic",
      "activities",
      "members",
    ],
  },
  director: {
    firstEn: "/en/nexus/dashboard",
    firstId: "/nexus/dashboard",
    menu: [
      "dashboard",
      "monitoring",
      "broadcast",
      "content",
      "reviews",
      "publications",
      "intellectual-property",
      "contracts",
      "academic",
      "activities",
      "members",
    ],
  },
  external_partner: {
    firstEn: "/en/nexus/publications",
    firstId: "/nexus/publications",
    menu: ["publications"],
  },
  intern: {
    firstEn: "/en/nexus/publications",
    firstId: "/nexus/publications",
    menu: ["publications"],
  },
  member: {
    firstEn: "/en/nexus/publications",
    firstId: "/nexus/publications",
    menu: [
      "publications",
      "intellectual-property",
      "contracts",
      "academic",
      "activities",
      "members",
    ],
  },
  officer: {
    firstEn: "/en/nexus/collection",
    firstId: "/nexus/collection",
    menu: [
      "dashboard",
      "monitoring",
      "content",
      "collection",
      "documents",
      "reviews",
      "publications",
      "intellectual-property",
      "contracts",
      "academic",
      "activities",
      "members",
    ],
  },
};

const problems = [];
const expectEqual = (label, actual, wanted) => {
  if (JSON.stringify(actual) !== JSON.stringify(wanted)) {
    problems.push(
      `${label}: got ${JSON.stringify(actual)}, wanted ${JSON.stringify(wanted)}`,
    );
  }
};

for (const [role, expected] of Object.entries(expectedRoles)) {
  const access = workspaceAccess.nexusWorkspaceAccessFromRoles([role]);
  const shell = shellContent.getNexusDashboardShellPreviewContent("id", access);
  const menu = shell.navigationGroups.flatMap((group) =>
    group.items.map((item) => item.id),
  );
  expectEqual(`${role} menu`, menu, expected.menu);
  expectEqual(
    `${role} first (id)`,
    shellContent.nexusFirstAccessibleHref(access, "id"),
    expected.firstId,
  );
  expectEqual(
    `${role} first (en)`,
    shellContent.nexusFirstAccessibleHref(access, "en"),
    expected.firstEn,
  );
  expectEqual(`${role} shell homeHref`, shell.homeHref, expected.firstId);
}

expectEqual(
  "multi-role priority",
  shellContent.nexusFirstAccessibleHref(
    workspaceAccess.nexusWorkspaceAccessFromRoles(["member", "director"]),
    "id",
  ),
  "/nexus/dashboard",
);
expectEqual(
  "revoked preferred fallback",
  shellContent.nexusFirstAccessibleHref(
    workspaceAccess.nexusWorkspaceAccessFromSession(["admin"], ["member.read"]),
    "id",
  ),
  "/nexus/members",
);
expectEqual(
  "custom role fallback",
  shellContent.nexusFirstAccessibleHref(
    workspaceAccess.nexusWorkspaceAccessFromSession(["custom"], ["kpi.read"]),
    "id",
  ),
  "/nexus/monitoring",
);
expectEqual(
  "no access profile fallback",
  shellContent.nexusFirstAccessibleHref(
    workspaceAccess.nexusWorkspaceAccessFromSession([], []),
    "en",
  ),
  "/en/nexus/profile",
);

if (problems.length > 0) {
  console.error(`Role routing checks failed:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(
  `${Object.keys(expectedRoles).length} system roles verified for menus and first screens`,
);
