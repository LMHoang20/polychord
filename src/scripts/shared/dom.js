/* ============================================================
   dom.js — small DOM helpers shared by every page.

   Pages don't use inline onclick="…" handlers. Markup names an
   action instead, and the page script maps names to functions:

     <button data-click="decode">Decode</button>
     <select data-change="setInstrument">…</select>
     <button data-click="playSlot" data-i="3">Play</button>
     <input data-keydown="slotKey" data-i="3">

     bindActions({ decode, setInstrument: el => setInstrument(el.value),
                   playSlot: (el, e) => playSlot(+el.dataset.i, e) });

   One listener per event type on the document handles every
   element, including ones added later with innerHTML.
   ============================================================ */

export const $ = id => document.getElementById(id);

export function val(id) { return $(id).value.trim(); }

// Restart the "pulsing" animation on the clicked button.
export function pulse(e) {
  const b = e && e.currentTarget;
  if (!b || !b.classList) return;
  b.classList.remove("pulsing");
  void b.offsetWidth;
  b.classList.add("pulsing");
}

const EVENTS = ["click", "change", "input", "keydown"];
const handlers = {};
let bound = false;

// handlers: { name: (element, event) => … }. Can be called more than once;
// later names are added to earlier ones.
export function bindActions(map, root = document) {
  Object.assign(handlers, map);
  if (bound || !root.addEventListener) return;
  bound = true;
  for (const type of EVENTS) {
    root.addEventListener(type, e => {
      const el = e.target && e.target.closest && e.target.closest(`[data-${type}]`);
      if (!el) return;
      const fn = handlers[el.dataset[type]];
      if (!fn) return;
      // Like an inline handler: currentTarget is the element that named the action.
      fn(el, withTarget(e, el));
    });
  }
}

function withTarget(e, el) {
  return new Proxy(e, {
    get(target, key) {
      if (key === "currentTarget") return el;
      const v = Reflect.get(target, key, target);
      return typeof v === "function" ? v.bind(target) : v;
    },
  });
}

// Escape text for innerHTML.
export function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
