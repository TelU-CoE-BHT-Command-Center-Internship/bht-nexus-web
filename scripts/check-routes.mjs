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
    `/nexus/${route.id}`,
    resolveNexusRoute(`/nexus/${sample(route.id)}`),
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
      to: `/nexus/${sample(route.id)}`,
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
  // The language switch keeps the page, or leads to the status page when English is not ready.
  expect(
    `switch /nexus/${route.id} to en`,
    switchLocaleHref(`/nexus/${sample(route.id)}`, "en"),
    ready ? `/en/nexus/${sample(route.en)}` : config.NEXUS_ENGLISH_STATUS_ROUTE,
  );
  expect(
    `switch /en/nexus/${route.en} to id`,
    switchLocaleHref(`/en/nexus/${sample(route.en)}`, "id"),
    `/nexus/${sample(route.id)}`,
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
// A domain slug that equals a page name must not be translated.
expect(
  "/nexus/monitoring/akademik",
  resolveNexusRoute("/nexus/monitoring/akademik"),
  {
    kind: "rewrite",
    to: "/id/nexus/monitoring/akademik",
  },
);
expect("unknown", resolveNexusRoute("/nexus/tidak-ada"), { kind: "pass" });

if (problems.length) {
  console.error(`Route table has problems:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(
  `${config.NEXUS_ROUTES.length} workspace routes match their pages and proxy rules`,
);
