/* ============================================================
   chrome.js — runs on every page (loaded by the Base layout):
   the language picker, the light/dark toggle, the plain-look toggle
   and the Projects menu. The saved theme and look are applied before
   first paint by an inline script in the layout's <head>; this only
   wires the toggles.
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
    // The labels come from the button (the page's language), English if it has none.
    const label = theme === "dark" ? btn.dataset.toLight || "Switch to light theme" : btn.dataset.toDark || "Switch to dark theme";
    btn.setAttribute("aria-label", label);
    btn.title = btn.getAttribute("aria-label");
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === "dark" ? "#0b0a1a" : "#f4f4ec";
  document.dispatchEvent(new CustomEvent("themechange", { detail: theme }));
}

export const LOOK_KEY = "look";

// "plain": flat colours, no gradients or glows; "full": the default.
export function currentLook() {
  return document.documentElement.dataset.look === "plain" ? "plain" : "full";
}

export function setLook(look) {
  if (look === "plain") document.documentElement.dataset.look = "plain";
  else delete document.documentElement.dataset.look;
  try { localStorage.setItem(LOOK_KEY, look); } catch (e) { /* private mode */ }
  const btn = document.getElementById("lookBtn");
  if (btn) btn.setAttribute("aria-pressed", String(look === "plain"));
  document.dispatchEvent(new CustomEvent("lookchange", { detail: look }));
}

export function initChrome() {
  initLanguagePicker(document.getElementById("langSelect"));

  const btn = document.getElementById("themeBtn");
  setTheme(currentTheme());
  if (btn) btn.addEventListener("click", () => setTheme(currentTheme() === "dark" ? "light" : "dark"));

  const lookBtn = document.getElementById("lookBtn");
  if (lookBtn) {
    lookBtn.setAttribute("aria-pressed", String(currentLook() === "plain"));
    lookBtn.addEventListener("click", () => setLook(currentLook() === "plain" ? "full" : "plain"));
  }

  // The Projects menu is a <details>: close it on outside click or Escape.
  const menu = document.querySelector(".nav-menu");
  if (menu) {
    document.addEventListener("click", e => { if (menu.open && !menu.contains(e.target)) menu.open = false; });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); } });
  }
}
