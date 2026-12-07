// Harmony Checker's modules, imported directly, plus a helper that evaluates a test
// expression with every export in scope (so a test can say
// `checkScore(scoreFromText({...}))` without importing each name).
import * as theory from "../../src/scripts/harmony/theory.js";
import * as score from "../../src/scripts/harmony/score.js";
import * as checker from "../../src/scripts/harmony/checker.js";
import * as harmonizer from "../../src/scripts/harmony/harmonizer.js";
import * as render from "../../src/scripts/harmony/render.js";
import * as editor from "../../src/scripts/harmony/editor.js";

export const SCOPE = Object.assign({}, theory, score, checker, harmonizer, render, editor);

// Make values global (document, window, localStorage…) for modules that touch the DOM.
export function setGlobals(globals) {
  for (const [k, v] of Object.entries(globals)) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
}

// globals: installed on globalThis first, and in scope for expressions too.
export function load(globals = {}) {
  setGlobals(globals);
  const scope = { ...SCOPE, ...globals };
  const names = Object.keys(scope);
  const run = expr => new Function(...names, `return (${expr});`)(...names.map(n => scope[n]));
  return {
    get: run,
    // Plain-data copy, so deepStrictEqual sees ordinary objects.
    data: expr => JSON.parse(JSON.stringify(run(expr))),
  };
}

// Source text for a score built with scoreFromText (see score.js).
export function scoreSource(o) {
  return `scoreFromText(${JSON.stringify(o)})`;
}
