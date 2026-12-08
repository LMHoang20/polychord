// Imports the site's ES modules (src/scripts/) the way a page would run them,
// with a minimal fake DOM on globalThis covering what the page code touches.
// No dependencies and no build: Node imports the real source files.
const SRC = new URL("../src/scripts/", import.meta.url);
let fresh = 0;

export function fakeElement(id, value = "") {
  const classes = new Set();
  return {
    id, value, innerHTML: "", textContent: "", className: "", disabled: false, hidden: false,
    style: {}, dataset: {},
    classList: {
      add: (...c) => c.forEach(x => classes.add(x)),
      remove: (...c) => c.forEach(x => classes.delete(x)),
      toggle: (c, on) => (on ?? !classes.has(c)) ? classes.add(c) : classes.delete(c),
      contains: c => classes.has(c),
    },
    focus() {}, addEventListener() {}, appendChild() {}, setAttribute() {}, closest: () => null,
  };
}

// fields: initial element values by id, e.g. { lower: "C" }. search: location.search.
// globals: extra globals, e.g. { localStorage }.
// strings: the page's embedded strings (Base.astro's #i18n-strings), e.g. strings("en", ["modulation"]).
export function installDom({ fields = {}, search = "", globals = {}, strings } = {}) {
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, fakeElement(id, fields[id] ?? ""));
      return elements.get(id);
    },
    createElement: tag => fakeElement(tag),
    querySelector: () => null,
    querySelectorAll: () => [],
    documentElement: { dataset: {}, lang: "en" },
    addEventListener() {},
  };
  const window = { location: { search } };
  const history = { replaceState(_s, _t, url) { window.location.search = url; } };
  if (strings) document.getElementById("i18n-strings").textContent = JSON.stringify(strings);
  Object.assign(globalThis, { document, window, history, ...globals });
  return document;
}

// files: module paths under src/scripts/, e.g. ["shared/audio.js", "jazz/modulation.js"].
// The last one is imported fresh, so its module state starts over, and its
// init() runs like the page would run it (pass { init: false } to skip).
// get(expr) evaluates an expression with every loaded module's exports in
// scope (current values, so `export let` state reads live); data(expr) is a
// plain JSON copy; el(id) is the fake element.
export async function load(files, opts = {}) {
  const document = installDom(opts);
  const mods = [];
  for (const [i, f] of files.entries()) {
    const url = new URL(f, SRC).href + (i === files.length - 1 ? `?fresh=${fresh++}` : "");
    mods.push(await import(url));
  }
  const page = mods.at(-1);
  if (opts.init !== false && typeof page.init === "function") page.init();
  const get = expr => {
    const scope = Object.assign({}, ...mods);
    return Function(...Object.keys(scope), `return (${expr});`)(...Object.values(scope));
  };
  return {
    mod: page,
    get,
    data: expr => JSON.parse(JSON.stringify(get(expr))),
    el: id => document.getElementById(id),
  };
}
