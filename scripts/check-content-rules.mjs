// Checks the field rules of the content editor. Run: npm run check:content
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

const { formatFieldLabel, validateContentDocument } = load(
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

console.log("content editor field rules hold");
