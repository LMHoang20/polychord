import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { SITE, GROUPS, PROJECTS, MENU, projectUrl } from "../src/site.js";
import { SITE_I18N, LANGUAGES } from "../src/scripts/shared/i18n.js";
import { ICONS } from "../src/icons.js";

const file = path => new URL(`../${path}`, import.meta.url);
const read = path => readFileSync(file(path), "utf8");

test("site: every project has a page that starts its script, and belongs to a group", () => {
  const groups = new Set(GROUPS.map(g => g.id));
  for (const p of PROJECTS) {
    assert.ok(groups.has(p.group), `${p.slug}: unknown group ${p.group}`);
    assert.equal(projectUrl(p.slug), `/projects/${p.slug}`);
    const page = read(`src/pages/projects/${p.slug}.astro`);
    assert.match(page, new RegExp(`project="${p.slug}"`), `${p.slug}.astro passes its slug to the layout`);
    assert.match(page, /<script>\s*import \{ init \} from "[^"]+";\s*init\(\);\s*<\/script>/, `${p.slug}.astro runs its init()`);
  }
  assert.equal(new Set(PROJECTS.map(p => p.slug)).size, PROJECTS.length, "slugs are unique");
  // The Projects menu: Harmony Checker and Tab Player on top, every project once
  assert.deepEqual(MENU.slice(0, 2).map(p => p.slug), ["harmony", "tabs"]);
  assert.deepEqual(MENU.map(p => p.slug).sort(), PROJECTS.map(p => p.slug).sort());
});

test("site: every page uses the shared layout, and no markup has inline event handlers", () => {
  const pages = [];
  (function walk(dir) {
    for (const f of readdirSync(file(dir), { withFileTypes: true })) {
      const p = `${dir}/${f.name}`;
      if (f.isDirectory()) walk(p);
      else if (f.name.endsWith(".astro") && !f.name.startsWith("_")) pages.push(p);
    }
  })("src/pages");
  assert.ok(pages.length >= PROJECTS.length + 4);
  for (const p of pages) {
    const src = read(p);
    assert.match(src, /import Base from "[^"]*layouts\/Base\.astro"/, p);
    assert.doesNotMatch(src, /\son[a-z]+=["{]/, `${p} has an inline on…= handler`);
  }
});

test("site: project names in the nav are translated in every language", () => {
  for (const lang of Object.keys(LANGUAGES).filter(l => l !== "en")) {
    for (const p of PROJECTS) assert.ok(SITE_I18N[lang][p.i18n], `${lang} has ${p.i18n}`);
  }
});

test("site: old TonyPoly URLs redirect to their project pages", () => {
  const vercel = JSON.parse(read("vercel.json"));
  const rules = vercel.redirects.map(r => ({ re: new RegExp(`^${r.source}$`), to: r.destination }));
  const resolve = path => {
    for (const r of rules) { const m = r.re.exec(path); if (m) return r.to.replace(/\$(\d)/g, (_, i) => m[i]); }
    return path;
  };
  for (const slug of ["polychord", "modulation", "multinotes", "randomizer", "tabs"]) {
    assert.equal(resolve(`/${slug}.html`), `/projects/${slug}`);
    assert.equal(resolve(`/${slug}`), `/projects/${slug}`);
  }
  assert.equal(resolve("/tonymony"), "/projects/harmony");
  assert.equal(vercel.cleanUrls, true);
  assert.equal(SITE.url, "https://tonypoly.vercel.app");
});

test("site: assets the pages point at exist", () => {
  for (const path of ["public/assets/donate-qr.png", "public/fonts/Bravura.woff2", "public/fonts/OFL.txt",
    "public/assets/instruments/CREDITS.txt", "public/assets/tabs/etude-e-minor.musicxml", "public/assets/tabs/ode-to-joy.musicxml"]) {
    assert.ok(existsSync(file(path)), path);
  }
});

test("site: icons are SVG drawings, never emoji (those look different on every device)", () => {
  for (const p of PROJECTS) assert.ok(ICONS[p.icon], `${p.slug}: no icon named ${p.icon}`);
  for (const path of ["src/pages/index.astro", "src/pages/404.astro", "src/pages/donate.astro", "src/pages/projects/index.astro",
    ...PROJECTS.map(p => `src/pages/projects/${p.slug}.astro`)]) {
    for (const m of read(path).matchAll(/<PageHeader icon="([^"]+)"|<Icon name="([^"]+)"/g)) assert.ok(ICONS[m[1] || m[2]], `${path}: ${m[1] || m[2]}`);
  }
});
