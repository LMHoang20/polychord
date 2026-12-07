# tonymony/

TonyMony (tonymony.vercel.app) used to be its own site, deployed from this
folder by a separate Vercel project (Root Directory: `tonymony`). It is now
the Harmony Checker on TonyPoly, so this folder only redirects: `vercel.json`
sends every TonyMony address to https://tonypoly.vercel.app/projects/harmony
(permanent), and `public/index.html` is a fallback in case it isn't applied.
