// Checks the workspace address table (configs/routes.ts) against the pages in src/app/[locale]/nexus
// and against the proxy rules (src/i18n/nexus-routes.ts). Run: npm run check:routes
import { existsSync, readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const load = (file, requires = {}) => {
  const js = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: {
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
const config = load("configs/routes.ts");
const { resolveNexusRoute, switchLocaleHref } = load(
  "src/i18n/nexus-routes.ts",
  {
    "@configs/routes": config,
  },
);

const problems = [];
const expect = (what, actual, wanted) => {
  if (JSON.stringify(actual) !== JSON.stringify(wanted))
    problems.push(
      `${what}: got ${JSON.stringify(actual)}, wanted ${JSON.stringify(wanted)}`,
    );
};
const sample = (pattern) =>
  pattern.replace(/:(\w+)/g, (_, name) => `sample-${name}`);
const folder = (pattern) => pattern.replace(/:(\w+)/g, "[$1]");
const seenId = new Set();
const seenEn = new Set();

for (const route of config.NEXUS_ROUTES) {
  for (const [set, key] of [
    [seenId, route.id],
    [seenEn, route.en],
  ]) {
    if (set.has(key)) problems.push(`address "${key}" appears twice`);
    set.add(key);
  }
  const base = "src/app/[locale]/nexus";
  const page =
    route.en === "sign-in"
      ? `${base}/sign-in`
      : `${base}/(workspace)/${folder(route.en)}`;
  if (!existsSync(`${page}/page.tsx`))
    problems.push(`${route.en}: no page at ${page}/page.tsx`);

  expect(
    `/nexus/${route.en}`,
    resolveNexusRoute(`/nexus/${sample(route.en)}`),
    {
      kind: "rewrite",
      to: `/id/nexus/${sample(route.en)}`,
    },
  );
  expect(
    `/id/nexus/${route.en}`,
    resolveNexusRoute(`/id/nexus/${sample(route.en)}`),
    {
      kind: "redirect",
      to: `/nexus/${sample(route.en)}`,
    },
  );
  const ready = config.NEXUS_ENGLISH_READY.includes(route.en.split("/")[0]);
  expect(
    `/en/nexus/${route.en}`,
    resolveNexusRoute(`/en/nexus/${sample(route.en)}`),
    ready
      ? { kind: "pass" }
      : { kind: "redirect", to: config.NEXUS_ENGLISH_STATUS_ROUTE },
  );
  // The language switch keeps the English address segment and toggles only the /en prefix.
  expect(
    `switch /nexus/${route.en} to en`,
    switchLocaleHref(`/nexus/${sample(route.en)}`, "en"),
    ready ? `/en/nexus/${sample(route.en)}` : config.NEXUS_ENGLISH_STATUS_ROUTE,
  );
  expect(
    `switch /en/nexus/${route.en} to id`,
    switchLocaleHref(`/en/nexus/${sample(route.en)}`, "id"),
    `/nexus/${sample(route.en)}`,
  );
}
for (const legacy of config.NEXUS_LEGACY_ROUTES) {
  expect(
    `legacy /nexus/${legacy.id}`,
    resolveNexusRoute(`/nexus/${sample(legacy.id)}`),
    {
      kind: "redirect",
      to: `/nexus/${sample(legacy.en)}`,
    },
  );
}
for (const slug of config.NEXUS_ENGLISH_READY)
  if (!config.NEXUS_ROUTES.some((route) => route.en.split("/")[0] === slug))
    problems.push(`ready page "${slug}" is not in the table`);

expect("/nexus", resolveNexusRoute("/nexus"), {
  kind: "rewrite",
  to: "/id/nexus",
});
expect("/id/nexus", resolveNexusRoute("/id/nexus"), {
  kind: "redirect",
  to: "/nexus",
});
expect("/en/nexus", resolveNexusRoute("/en/nexus"), { kind: "pass" });
expect("status page", resolveNexusRoute(config.NEXUS_ENGLISH_STATUS_ROUTE), {
  kind: "pass",
});
// Legacy Indonesian monitoring domain slugs redirect cleanly to English domain slugs.
expect(
  "/nexus/monitoring/akademik",
  resolveNexusRoute("/nexus/monitoring/akademik"),
  {
    kind: "redirect",
    to: "/nexus/monitoring/academic",
  },
);
// A domain slug like academic is preserved inside /monitoring/academic (not treated as /academic).
expect(
  "/nexus/monitoring/academic",
  resolveNexusRoute("/nexus/monitoring/academic"),
  {
    kind: "rewrite",
    to: "/id/nexus/monitoring/academic",
  },
);
// An unknown address reaches the workspace, which shows its own "not found" page.
expect("unknown", resolveNexusRoute("/nexus/tidak-ada"), {
  kind: "rewrite",
  to: "/id/nexus/tidak-ada",
});
expect("unknown in English", resolveNexusRoute("/en/nexus/tidak-ada"), {
  kind: "pass",
});
expect(
  "switch keeps the query",
  switchLocaleHref("/nexus/reviews?record=1", "en"),
  "/en/nexus/reviews?record=1",
);

if (problems.length) {
  console.error(`Route table has problems:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(
  `${config.NEXUS_ROUTES.length} workspace routes match their pages and proxy rules`,
);
