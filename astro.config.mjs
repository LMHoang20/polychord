// Astro builds the site into dist/: one static HTML file per page, with each
// page's scripts and styles bundled. No server code; Vercel serves the files.
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://tonypoly.vercel.app",
  // /projects/tabs.html, served at /projects/tabs (cleanUrls in vercel.json).
  build: { format: "file" },
  trailingSlash: "never",
  devToolbar: { enabled: false },
});
