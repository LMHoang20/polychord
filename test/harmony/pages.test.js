import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const ROOT = new URL("../../", import.meta.url);
const read = path => readFileSync(new URL(path, ROOT), "utf8");
const page = read("src/pages/[...lang]/projects/harmony.astro");
const scripts = readdirSync(new URL("src/scripts/harmony/", ROOT)).map(f => [f, read(`src/scripts/harmony/${f}`)]);

test("harmony page starts app.js from a bundled module script", () => {
  assert.match(page, /<script>\s*import \{ init \} from "\.\.\/\.\.\/\.\.\/scripts\/harmony\/app\.js";\s*init\(\);\s*<\/script>/);
  assert.match(page, /<Base [^>]*project="harmony"/);
});

test("every element app.js looks up by id is on the page", () => {
  const app = read("src/scripts/harmony/app.js");
  const ids = [...app.matchAll(/getElementById\("([\w-]+)"\)/g)].map(m => m[1]);
  assert.ok(ids.length > 10);
  for (const id of new Set(ids)) assert.match(page, new RegExp(`id="${id}"`), id);
  // Tabs point at their panels.
  for (const m of page.matchAll(/aria-controls="([\w-]+)"/g)) assert.match(page, new RegExp(`id="${m[1]}"`));
});

test("no inline event handlers in the page or in generated markup", () => {
  assert.doesNotMatch(page, /\son[a-z]+="/);
  for (const [f, src] of scripts) assert.doesNotMatch(src, /\son(click|change|input|keydown|error|load)=/, f);
});

test("harmony.css rules are all scoped under .hm", () => {
  const css = read("src/styles/harmony.css").replace(/\/\*[\s\S]*?\*\//g, "").replace(/@font-face\s*\{[^}]*\}/g, "");
  const selectors = [...css.matchAll(/(?:^|\})\s*([^{}@]+?)\s*\{/g)].map(m => m[1].trim()).filter(s => !/^(from|to|\d+%)$/.test(s));
  assert.ok(selectors.length > 50);
  for (const sel of selectors) for (const part of sel.split(",")) assert.match(part.trim(), /^\.hm\b/, part.trim());
});
