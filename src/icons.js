// The site's icons: 24×24 line drawings that take the text colour
// (currentColor), so they look the same on every device and follow the
// theme. Used through components/Icon.astro; projects name theirs in site.js.
export const ICONS = {
  // Three white keys and two black ones
  piano: `<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 12.5V20M15 12.5V20"/><rect x="7.4" y="4" width="3.2" height="8.5" rx=".6" fill="currentColor"/><rect x="13.4" y="4" width="3.2" height="8.5" rx=".6" fill="currentColor"/>`,
  // Two arrows trading places: from one key to another
  modulation: `<path d="M4 8h14M14.5 4.5 18 8l-3.5 3.5"/><path d="M20 16H6M9.5 12.5 6 16l3.5 3.5"/>`,
  // A chord: three noteheads on one stem
  multinotes: `<path d="M14.6 3.5v14.6"/><ellipse cx="12" cy="18.2" rx="2.8" ry="2.1" transform="rotate(-20 12 18.2)" fill="currentColor"/><ellipse cx="17.2" cy="13.9" rx="2.8" ry="2.1" transform="rotate(-20 17.2 13.9)" fill="currentColor"/><ellipse cx="12" cy="9.6" rx="2.8" ry="2.1" transform="rotate(-20 12 9.6)" fill="currentColor"/><path d="M4.5 9.5a7 7 0 0 0 0 7M7 11a3.6 3.6 0 0 0 0 4"/>`,
  // A die showing five
  randomizer: `<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><g fill="currentColor" stroke="none"><circle cx="8.3" cy="8.3" r="1.5"/><circle cx="15.7" cy="8.3" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="8.3" cy="15.7" r="1.5"/><circle cx="15.7" cy="15.7" r="1.5"/></g>`,
  // A treble clef
  harmony: `<path d="M10.7 18.9 13.3 4.6c.3-1.6 2-1.7 2.2-.2.3 2.1-1.5 3.9-3.8 5.6-2.5 1.9-4.2 3.7-4.2 6.2 0 2.5 2.1 4.2 4.6 4.2 2.4 0 4.1-1.6 4.1-3.6 0-1.8-1.4-3.2-3.2-3.2-1.7 0-2.9 1.2-2.9 2.7 0 1.1.8 2 1.8 2.1"/><path d="M10.7 18.9c-.3 1.6-1.2 2.4-2.4 2.3-1-.1-1.6-.8-1.5-1.6.1-.7.7-1.1 1.3-1"/>`,
  // An acoustic guitar: body, sound hole, neck and head
  tabs: `<path d="M13.2 9.3c-1.6-1.4-4-1.5-5.4-.1-.8.8-1 1.8-.9 2.7-1.2.1-2.3.6-3.1 1.4-1.9 1.9-1.6 5.2.6 7.3 2.1 2.2 5.4 2.5 7.3.6.8-.8 1.3-1.9 1.4-3.1.9.1 1.9-.1 2.7-.9 1.4-1.4 1.3-3.8-.1-5.4"/><circle cx="10.6" cy="14.8" r="1.6"/><path d="m12.2 13.2 6.8-6.8"/><path d="m17.6 4.6 1.8 1.8M19.2 3l1.8 1.8M18 7.4l2.6-2.6"/>`,
  // Four tiles
  projects: `<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>`,
  heart: `<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z"/>`,
  // Two beamed eighth notes
  // The site's logo: a guitar pick with a Pacifico T, drawn as outlines (public/favicon.svg is the filled version)
  pick: `<path d="M11.1 20.85C8.25 18.2 3.45 12.15 3.55 7.65 3.65 4.6 7.3 3 12 3s8.35 1.6 8.45 4.65c.1 4.5-4.7 10.55-7.55 13.2-.5.5-1.3.5-1.8 0Z" transform="translate(0 .6)"/><path d="M45.24 20.23Q45.24 21.23 44.68 21.69Q44.12 22.15 42.89 22.06Q40.15 21.85 38.61 21.77Q37.07 21.69 34.56 21.66Q33.43 27.28 32.49 32.95Q32.15 35.03 31.79 37.76Q31.42 40.49 31.3 42.17Q31.24 43.05 30.57 43.53Q29.89 44 28.95 44Q27.94 44 27.39 43.51Q26.84 43.02 26.84 42.23Q26.84 41.5 27.07 39.8Q27.3 38.11 27.61 36.25Q27.94 34.39 28.12 33.01Q28.46 30.69 28.89 28.41Q29.31 26.12 29.74 24.07Q29.83 23.62 29.96 23.02Q30.08 22.42 30.23 21.69Q27.24 21.78 25.53 22.18Q23.82 22.58 23.1 23.29Q22.39 24.01 22.39 25.14Q22.39 26.18 23 27.12Q23.12 27.34 23.12 27.58Q23.12 28.16 22.43 28.67Q21.75 29.17 21.01 29.17Q20.5 29.17 20.16 28.86Q19.55 28.35 19.15 27.38Q18.76 26.42 18.76 25.2Q18.76 22.61 20.45 21.04Q22.14 19.46 25.61 18.73Q29.07 18 34.5 18Q37.86 18 39.86 18.12Q41.86 18.24 43.35 18.52Q44.3 18.7 44.77 19.16Q45.24 19.62 45.24 20.23Z" transform="matrix(.3375 0 0 .3375 1.2 1.1625)" fill="currentColor" stroke="none"/>`,
  // The theme toggle: a moon (switch to dark) and a sun (switch to light)
  moon: `<path d="M19.78 13.88A8 8 0 1 1 11.88 4a6.5 6.5 0 0 0 7.9 9.88Z"/>`,
  sun: `<circle cx="12" cy="12" r="3.8"/><path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.28 5.28l1.77 1.77M16.95 16.95l1.77 1.77M5.28 18.72l1.77-1.77M16.95 7.05l1.77-1.77"/>`,
  // The look toggle: a sparkle (full look, gradients and glows) and a centred one struck through (plain)
  sparkle: `<path d="M12 3.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5Z"/><path d="M18.5 15.5c.25 1.6 1 2.35 2.5 2.5-1.5.15-2.25.9-2.5 2.5-.25-1.6-1-2.35-2.5-2.5 1.5-.15 2.25-.9 2.5-2.5Z"/>`,
  sparkleOff: `<path d="M12 5.5c.6 3.9 2.6 5.9 6.5 6.5-3.9.6-5.9 2.6-6.5 6.5-.6-3.9-2.6-5.9-6.5-6.5 3.9-.6 5.9-2.6 6.5-6.5Z"/><path d="M4.5 19.5 19.5 4.5"/>`,
  note: `<path d="M9 17.5V5.5l11-2v12"/><ellipse cx="6.6" cy="17.6" rx="2.6" ry="2" fill="currentColor"/><ellipse cx="17.6" cy="15.6" rx="2.6" ry="2" fill="currentColor"/>`,
};
