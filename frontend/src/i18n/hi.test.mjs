import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import HI from "./hi.js";
import { SCENES } from "../ar/crossing.js";
import { ITEMS, BINS } from "../ar/sorting.js";

const src = fileURLToPath(new URL("..", import.meta.url));
const files = readdirSync(src, { recursive: true }).filter((f) => /\.jsx?$/.test(f) && !/admin|test|i18n/.test(f));

// Every sentence written as t("...") or as an error fallback must have Hindi.
test("every sentence in the screens is translated", () => {
  const missing = new Set();
  for (const file of files) {
    const code = readFileSync(src + "/" + file, "utf8");
    for (const [, key] of code.matchAll(/(?:(?<![\w.])t\(\s*|errorMessage\(\w+, )"((?:[^"\\]|\\.)*)"/g)) {
      if (!(key in HI)) missing.add(key);
    }
  }
  assert.deepEqual([...missing], []);
});

test("the games are translated", () => {
  const words = [...SCENES.map((s) => s.why), ...ITEMS.map((i) => i.name), ...Object.values(BINS).flatMap((b) => [b.label, b.hint])];
  assert.deepEqual(words.filter((w) => !(w in HI)), []);
});

test("blanks to be filled in are kept", () => {
  const blanks = (s) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  for (const [english, hindi] of Object.entries(HI)) assert.equal(blanks(hindi), blanks(english), english);
});
