/* ============================================================
   chrome.js — runs on every page (loaded by the Base layout):
   the language picker, the light/dark toggle and the Projects menu.
   The saved theme is applied before first paint by an inline script
   in the layout's <head>; this only wires the toggle.
   ============================================================ */
import { initLanguagePicker } from "./i18n.js";

export const THEME_KEY = "theme";

export function currentTheme() {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* private mode */ }
  const btn = document.getElementById("themeBtn");
  if (btn) {
    btn.textContent = theme === "dark" ? "☀" : "☾";
    btn.setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
    btn.title = btn.getAttribute("aria-label");
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === "dark" ? "#0b0a1a" : "#f6f4ef";
  document.dispatchEvent(new CustomEvent("themechange", { detail: theme }));
}

export function initChrome() {
  initLanguagePicker(document.getElementById("langSelect"));

  const btn = document.getElementById("themeBtn");
  setTheme(currentTheme());
  if (btn) btn.addEventListener("click", () => setTheme(currentTheme() === "dark" ? "light" : "dark"));

  // The Projects menu is a <details>: close it on outside click or Escape.
  const menu = document.querySelector(".nav-menu");
  if (menu) {
    document.addEventListener("click", e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); } });
  }
}
