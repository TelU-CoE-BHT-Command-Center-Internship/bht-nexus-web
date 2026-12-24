// Checks the field rules of the content editor and the amounts the forms accept. Run: npm run check:content
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

const { formatFieldLabel, layoutBlockOfType, validateContentDocument } = load(
  "src/features/content-editor/content-schema.ts",
  {
    "@/i18n/fill": load("src/i18n/fill.ts"),
    "@data/content/content-editor-fields.json": {
      __esModule: true,
      default: JSON.parse(
        readFileSync("data/content/content-editor-fields.json", "utf8"),
      ),
    },
  },
);
const { divideEmptyFields, metadataCompletionResolvedValue } = load(
  "src/shared/metadata-completion/metadata-completion-model.ts",
);
const text = {
  emptyArrayError: "{path}",
  emptyBilingualText: "{path}",
  emptyText: "{path}",
  invalidImageKey: "{path}",
};
const count = (key, value) => validateContentDocument(key, value, text).length;
const empty = { en: "", id: "" };
const filled = { en: "a", id: "a" };

assert.equal(formatFieldLabel("title", "id"), "Judul");

// A table cell of a member profile may be empty, as in the old site's tables.
assert.equal(
  count("member-profiles", {
    wac: { tables: [{ title: filled, rows: [[filled, empty]] }] },
  }),
  0,
);
// Any other empty text is refused.
assert.equal(count("member-profiles", { wac: { name: empty } }), 1);
assert.equal(count("home", { rows: [[empty]] }), 1);
// A new block starts with an empty type and anchor, which the landing page cannot build.
assert.equal(count("layout", { blocks: [{ anchor: "", type: "" }] }), 2);
assert.equal(count("members", { rows: [{ no: "", slug: null }] }), 0);
// An image field needs a file name.
assert.equal(count("home", { hero: { image: "" } }), 1);
assert.equal(count("home", { hero: { image: "lab-hero.jpg" } }), 0);
// A new image value starts empty, never as a file that does not exist.
assert.ok(
  !readFileSync(
    "src/features/content-editor/content-editor.tsx",
    "utf8",
  ).includes("hero.png"),
);

// The amounts of the forms are the ones the server reads (readMoney in the backend).
const { isRupiahAmount } = load("src/lib/rupiah.ts");
for (const amount of [
  "1500000",
  "1.500.000",
  "Rp 1.500.000,-",
  "Rp1.500.000,00",
  "IDR 1,500,000",
])
  assert.equal(isRupiahAmount(amount), true, amount);
for (const amount of [
  "",
  "1.5",
  "1,5 juta",
  "1.500.00",
  "15.00.000",
  "1234567890123456",
])
  assert.equal(isRupiahAmount(amount), false, amount);

// A typed number follows the language of the page.
const { parseTypedNumber } = load("src/lib/typed-number.ts");
for (const [typed, locale, value] of [
  ["1.500", "id", 1500],
  ["1.234.567,5", "id", 1234567.5],
  ["1,5", "id", 1.5],
  ["0.125", "id", 0.125],
  ["1,500", "en", 1500],
  ["1.5", "en", 1.5],
  ["-1", "id", Number.NaN],
  ["1.50.0", "id", Number.NaN],
  ["", "id", Number.NaN],
])
  assert.equal(parseTypedNumber(typed, locale), value, `${typed} (${locale})`);

// A block keeps only the fields its new type may have.
const block = (value, type) =>
  JSON.stringify(layoutBlockOfType({ anchor: "a", ...value }, type));
assert.equal(
  block({ type: "" }, "projects"),
  '{"anchor":"a","type":"projects","source":"research"}',
);
assert.equal(
  block({ layout: "grid", source: "news", type: "projects" }, "gallery"),
  '{"anchor":"a","type":"gallery","source":"training","layout":"grid"}',
);
assert.equal(
  block({ layout: "grid", source: "news", type: "projects" }, "hero"),
  '{"anchor":"a","type":"hero"}',
);

// An approved "not available" or "not applicable" is no longer missing, but may be filled in later.
const divided = divideEmptyFields(["title", "quartile", "evidenceUrl"], {
  evidenceUrl: { reason: null, status: "not-available" },
  publisherUrl: { reason: "No link", status: "not-applicable" },
  quartile: { reason: "Not indexed", status: "not-available" },
});
assert.equal(divided.missingFields.join(), "title");
assert.equal(divided.optionalFields.join(), "quartile,evidenceUrl");
assert.equal(divided.quality, "incomplete");
// An answer for a field that has a value is ignored.
assert.equal(divided.resolvedMetadata.publisherUrl, undefined);
const labels = { resolutionLabels: { "not-available": "Not available" } };
const shown = (key) =>
  metadataCompletionResolvedValue(labels, divided.resolvedMetadata, key, "-");
assert.equal(shown("quartile"), "Not available · Not indexed");
assert.equal(shown("evidenceUrl"), "Not available");
assert.equal(shown("title"), "-");
assert.equal(
  divideEmptyFields(["quartile"], {
    quartile: { reason: null, status: "not-available" },
  }).quality,
  "complete",
);
// A server without the answers keeps every empty field missing.
assert.equal(divideEmptyFields(["title"], undefined).missingFields.length, 1);

console.log("content editor field rules hold");
