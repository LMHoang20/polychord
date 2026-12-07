/* ============================================================
   messages.js: the checker's messages in the page's language.
   checker.js writes its messages in English; each is matched against
   the patterns below and rebuilt from the language's template
   ("m_<key>" in the harmonyMessages namespace of src/i18n/locales/),
   with the voices, roles and intervals inside it translated through
   that namespace's "terms". A language without these templates shows
   the messages as written.

   dict is the page's strings (shared/i18n.js strings()); tests pass one.
   ============================================================ */
import { strings } from "../shared/i18n.js";

// English message patterns, in the order they're tried, and the template key for each.
export const MSG_PATTERNS = [
  [/^Can't read "(.*)": (.*)\.$/, "numeral"],
  [/^Add Roman numerals under the bass to check the chords too\. For now only voice leading is checked\.$/, "nonum"],
  [/^Voice crossing: the (\w+) \((\S+)\) is below the (\w+) \((\S+)\)\.$/, "cross"],
  [/^Spacing: (\w+) and (\w+) are (.+) apart\. Keep them within (an octave|two octaves)\.$/, "space"],
  [/^(\S+) is outside the usual (\w+) range \((.+)\)\.$/, "range"],
  [/^(\w+): (\S+) should be spelled (\S+) in (\S+) \((.*)\)\.$/, "spell"],
  [/^(\w+): (\S+) isn't in (\S+) \((.*)\), and it isn't a passing or neighbour tone\.$/, "toneNb"],
  [/^(\w+): (\S+) isn't in (\S+) \((.*)\)\.$/, "tone"],
  [/^(.+): this runs across the bar line\. Shorten it so each bar adds up to (\d+\/\d+)\.$/, "across"],
  [/^The (\w+) part is empty\.$/, "empty"],
  [/^The (\w+) part stops at (bar .+, beat [\d.]+), before the other parts\.$/, "stops"],
  [/^The last bar is incomplete \((.+) of (\d+) beats\)\.$/, "lastbar"],
  [/^(\S+) leaves out the 5th \((\S+)\)\. That's fine only when the root is doubled\.$/, "no5"],
  [/^(\S+) is missing its (\S+) \((\S+)\)\.$/, "miss"],
  [/^(\S+) needs (\S+) \(the (\S+)\) in the bass, not (\S+)\.$/, "bass"],
  [/^Don't double (the .+) \((\S+)\) in (\S+)\.$/, "dbl"],
  [/^In a 6\/4 chord, double the bass \((\S+)\)\.$/, "six4"],
  [/^(\w+): (\S+) → (\S+) is an (.+)\. Augmented melodic intervals aren't allowed\.$/, "aug"],
  [/^(\w+): (\S+) → (\S+) leaps more than an octave\.$/, "leap8"],
  [/^(\w+): (\S+) → (\S+) leaps a 7th\. Avoid 7th leaps\.$/, "leap7"],
  [/^Parallel (\S+) between the (\w+) and (\w+) \((.+)\)\.$/, "par"],
  [/^Contrary (\S+) between the (\w+) and (\w+): perfect intervals in contrary motion still sound parallel\.$/, "con"],
  [/^Direct \(hidden\) (\S+) in the outer voices: the Soprano leaps into a (perfect \S+) in similar motion with the Bass\.$/, "dir"],
  [/^Unequal 5ths \(diminished → perfect\) between the (\w+) and (\w+)\.$/, "une"],
  [/^All four parts move up together\. Move at least one part the other way for independent lines\.$/, "allUp"],
  [/^All four parts move down together\. Move at least one part the other way for independent lines\.$/, "allDown"],
  [/^Overlap: the (\w+) moves to (\S+), below where the (\w+) just was \((\S+)\)\.$/, "ovBelow"],
  [/^Overlap: the (\w+) moves to (\S+), above where the (\w+) just was \((\S+)\)\.$/, "ovAbove"],
  [/^Cross relation: (\S+) in the (\w+) → (\S+) in the (\w+)\. Keep a chromatic change in the same voice \((\S+) → (\S+)\)\.$/, "xrel"],
  [/^(\w+): the 7th of (\S+) \((\S+)\) should resolve down by step\.$/, "res7"],
  [/^(\w+): the leading tone (\S+) should rise to (\S+)\.$/, "resLt"],
  [/^(\w+): the ♭6 of the (.+) \((\S+)\) should fall a half step\.$/, "resB6"],
  [/^(\w+): the ♯4 of the (.+) \((\S+)\) should rise a half step\.$/, "resS4"],
];

// Translate one captured piece of a message: a voice, a role, an interval…
// Note names and chord names are left as they are.
export function trWord(s, W) {
  if (W[s] !== undefined) return W[s];
  const iv = /^(doubly augmented|doubly diminished|perfect|major|minor|augmented|diminished) (\S+)$/.exec(s);
  if (iv) {
    const steps = ["unison", "2nd", "3rd", "4th", "5th", "6th", "7th", "octave"].indexOf(iv[2]);
    const n = steps >= 0 ? W.iv.n[steps] : W.iv.nth.replace("$n", parseInt(iv[2], 10));
    return W.iv.fmt.replace("$q", W.iv.q[iv[1]]).replace("$n", n);
  }
  return s.replace(/the (Soprano|Alto|Tenor|Bass)/g, (_m, v) => W[v]).replace(/^Every part$/, W["Every part"]);
}

// "bar 2, beat 3" in the page's language.
export function trPos(text, dict = strings()) {
  const m = /^bar (\d+), beat (.+)$/.exec(text);
  if (!dict.pos || !m) return text;
  return dict.pos.replace("$1", m[1]).replace("$2", m[2]);
}

// A checker message in the page's language; anything not recognised, or a
// language without templates, is shown as written.
export function trMsg(msg, dict = strings()) {
  if (!dict.terms) return msg;
  for (const [re, key] of MSG_PATTERNS) {
    const m = re.exec(msg);
    if (!m) continue;
    const tpl = dict["m_" + key];
    if (!tpl) return msg;
    const text = tpl.replace(/\$(\d)/g, (_x, i) => {
      const part = m[+i];
      return key === "stops" && i === "2" ? trPos(part, dict) : key === "numeral" && i === "2" ? part : trWord(part, dict.terms);
    });
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  return msg;
}
