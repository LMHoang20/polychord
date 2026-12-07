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
  note: `<path d="M9 17.5V5.5l11-2v12"/><ellipse cx="6.6" cy="17.6" rx="2.6" ry="2" fill="currentColor"/><ellipse cx="17.6" cy="15.6" rx="2.6" ry="2" fill="currentColor"/>`,
};
