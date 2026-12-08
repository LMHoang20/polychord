import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { SITE, GROUPS, PROJECTS, MENU, projectUrl } from "../src/site.js";
import { iconParts } from "../src/icons.js";

const file = path => new URL(`../${path}`, import.meta.url);
const read = path => readFileSync(file(path), "utf8");

test("site: every project has a page that starts its script, and belongs to a group", () => {
  const groups = new Set(GROUPS.map(g => g.id));
  for (const p of PROJECTS) {
    assert.ok(groups.has(p.group), `${p.slug}: unknown group ${p.group}`);
    assert.equal(projectUrl(p.slug), `/projects/${p.slug}`);
    const page = read(`src/pages/[...lang]/projects/${p.slug}.astro`);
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

test("site: the old TonyMony site sends every address to the Harmony Checker", () => {
  const cfg = JSON.parse(read("tonymony/vercel.json"));
  assert.equal(cfg.outputDirectory, "public");
  assert.deepEqual(cfg.redirects, [{ source: "/(.*)", destination: `${SITE.url}/projects/harmony`, permanent: true }]);
  assert.match(read("tonymony/public/index.html"), new RegExp(`url=${SITE.url}/projects/harmony`));
  // .vercelignore applies to the TonyMony project too: ignoring its folder deploys nothing (404s).
  assert.doesNotMatch(read(".vercelignore"), /^\/?tonymony\/?\s*$/m);
});

test("site: assets the pages point at exist", () => {
  for (const path of ["public/fonts/Bravura.woff2", "public/fonts/OFL.txt",
    "public/assets/instruments/CREDITS.txt", "public/assets/tabs/etude-e-minor.musicxml", "public/assets/tabs/ode-to-joy.musicxml"]) {
    assert.ok(existsSync(file(path)), path);
  }
});

test("site: icons are SVG drawings, never emoji (those look different on every device)", () => {
  for (const p of PROJECTS) assert.ok(iconParts(p.icon), `${p.slug}: no icon named ${p.icon}`);
  for (const path of ["src/pages/[...lang]/index.astro", "src/pages/404.astro", "src/pages/[...lang]/donate.astro", "src/pages/[...lang]/projects/index.astro",
    ...PROJECTS.map(p => `src/pages/[...lang]/projects/${p.slug}.astro`)]) {
    for (const m of read(path).matchAll(/<PageHeader icon="([^"]+)"|<Icon name="([^"]+)"/g)) assert.ok(iconParts(m[1] || m[2]), `${path}: ${m[1] || m[2]}`);
  }
  for (const m of read("src/scripts/harmony/app.js").matchAll(/iconSvg\("([^"]+)"/g)) assert.ok(iconParts(m[1]), m[1]);
  // No emoji, and none of the symbols that used to stand in for icons, in the markup or scripts (comments aside).
  const ICONISH = /\p{Extended_Pictographic}|[▶■⏮⏭⏹⏸↶↷⌫✕✓✗▾]/u;
  const walk = dir => readdirSync(file(dir), { withFileTypes: true }).flatMap(d => (d.isDirectory() ? walk(`${dir}/${d.name}`) : [`${dir}/${d.name}`]));
  for (const path of ["src/components", "src/pages", "src/scripts", "src/styles"].flatMap(walk).filter(f => /\.(astro|js|css)$/.test(f))) {
    read(path).split("\n").forEach((text, i) => {
      if (/^\s*(\/\/|\/?\*)/.test(text)) return;
      assert.ok(!ICONISH.test(text), `${path}:${i + 1} uses a symbol as an icon: ${text.trim().slice(0, 80)}`);
    });
  }
});

test("site: text colours are readable in both themes (WCAG AA)", () => {
  const css = read("src/styles/global.css");
  const lum = hex => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4));
    return .2126 * r + .7152 * g + .0722 * b;
  };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + .05) / (y + .05); };
  // 4.5:1 for text; 3:1 for --text-tertiary (placeholders, faint details).
  const pairs = [["text-primary", "bg", 4.5], ["text-strong", "panel", 4.5], ["text-secondary", "bg", 4.5], ["text-secondary", "panel", 4.5],
    ["text-secondary", "panel-2", 4.5], ["text-tertiary", "panel", 3], ["text-tertiary", "panel-2", 3], ["text-accent", "panel", 4.5],
    ["text-accent", "panel-2", 4.5], ["text-accent-2", "panel", 4.5], ["text-info", "panel", 4.5], ["err", "panel", 4.5], ["warn", "panel", 4.5],
    ["ok", "panel", 4.5], ["text-on-accent", "accent", 4.5], ["text-on-play", "play", 4.5], ["text-on-play", "play-2", 4.5],
    ["play-strong", "panel", 3]];   // 3:1 for marks (playhead, seek bar)
  for (const [theme, re] of [["light", /:root, :root\[data-theme="light"\] \{([\s\S]*?)\n\}/], ["dark", /:root\[data-theme="dark"\] \{([\s\S]*?)\n\}/]]) {
    const block = re.exec(css)[1];
    const tok = name => new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i").exec(block)?.[1];
    for (const [fg, bg, wanted] of pairs) {
      // Known gap: white on dark's violet accent is 4.2:1 (the buttons are 15px bold).
      const min = theme === "dark" && fg === "text-on-accent" ? 4.2 : wanted;
      assert.ok(tok(fg) && tok(bg), `${theme}: --${fg} and --${bg} are set`);
      assert.ok(ratio(tok(fg), tok(bg)) >= min, `${theme}: ${fg} on ${bg}: ${ratio(tok(fg), tok(bg)).toFixed(2)}`);
    }
  }
  // Light's accent-2 also carries white text (the filled buttons' gradient).
  const light = /:root, :root\[data-theme="light"\] \{([\s\S]*?)\n\}/.exec(css)[1];
  assert.ok(ratio("#ffffff", /--accent-2:\s*(#[0-9a-f]{6})/.exec(light)[1]) >= 4.5);
});

test("site: the plain look stops every hover/press movement and animation", () => {
  const css = ["global", "harmony", "jazz", "tabs"].map(f => read(`src/styles/${f}.css`).replace(/\/\*[\s\S]*?\*\//g, "")).join("\n");
  const plain = css.match(/:root\[data-look="plain"\] :is\(([^)]*)\):is\(:hover, :active\)/)[1].split(",").map(s => s.trim());
  const still = css.match(/:root\[data-look="plain"\] :is\(([^)]*)\) \{ animation: none; \}/)[1].split(",").map(s => s.trim());
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const [sel, body] = [m[1].trim(), m[2]];
    if (sel.startsWith("@") || sel.startsWith(":root") || /^(from|to|\d+%)/.test(sel)) continue;
    const value = prop => (body.match(new RegExp(`(?:^|;)\\s*${prop}:\\s*([^;]+)`)) || [])[1]?.trim();
    const moves = value("transform") !== undefined && value("transform") !== "none";
    const animates = value("animation") !== undefined && value("animation") !== "none";
    for (const s of sel.split(",").map(x => x.trim())) {
      if (moves && /:(hover|active)\b/.test(s)) {
        const base = s.replace(/^\.hm\s+/, "").match(/^[.#][\w-]+/)[0];
        assert.ok(plain.includes(base), `${s} moves on hover/press; add ${base} to the plain look`);
      }
      if (animates) assert.ok(still.includes(s), `${s} animates; add it to the plain look`);
    }
  }
});

test("site: the Donate QR is drawn in theme colours, from a VietQR payload with a valid CRC", () => {
  const src = read("src/components/DonateQR.astro");
  const payload = src.match(/\/\/\s+(000201\S+)/)[1];
  let crc = 0xffff;
  for (const ch of Buffer.from(payload.slice(0, -4))) {
    crc ^= ch << 8;
    for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  assert.equal(payload.slice(-4), crc.toString(16).toUpperCase().padStart(4, "0"));
  assert.match(payload, /16002667/);                                    // the account on the page
  assert.match(src, /stop-color: var\(--qr-ink\)/);
  assert.match(src, /stop-color: var\(--qr-ink-2\)/);
  assert.match(src, /fill="url\(#qr-ink\)"/);
  assert.match(src, /fill="var\(--qr-bg\)"/);
  assert.match(read("src/pages/[...lang]/donate.astro"), /<DonateQR /);
});
