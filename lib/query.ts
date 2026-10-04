// Plain-language search: "what's free today near me", "free this Friday night", "galleries in Harlem open Saturday".
// Everything runs in the browser. Recognized phrases become filters; the remaining words are matched as text.
import { nycNow, parseHours } from "./hours";
import type { AdmissionType } from "./types";

const DAY_WORDS: Record<string, number> = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2, wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4, friday: 5, fri: 5, saturday: 6, sat: 6,
};
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Parts of the day: window in minutes after midnight.
const PARTS: Record<string, { win: [number, number]; label: string }> = {
  morning: { win: [9 * 60, 12 * 60], label: "in the morning" },
  afternoon: { win: [12 * 60, 17 * 60], label: "in the afternoon" },
  evening: { win: [17 * 60, 24 * 60], label: "in the evening" },
  night: { win: [18 * 60, 24 * 60], label: "at night" },
  late: { win: [19 * 60, 24 * 60], label: "late" },
};

const FILLER = new Set(
  ("what whats what's which where wheres is are am be there any anything something stuff things thing places place spots spot " +
    "free freebies museum museums show me find give list i we us my our can could to do go see visit check out open opened " +
    "the a an and or in on at for of this that these next upcoming coming day days please nyc ny new york city near nearby " +
    "around close closest me to good fun cool best some all with kids family cheap no cost costs nothing pay paying today's " +
    "time times hours hour right now currently tonight today tomorrow weekend weekends during").split(" "),
);
const SYNONYMS: Record<string, string> = {
  galleries: "gallery", libraries: "library", archives: "archive", gardens: "garden", parks: "park",
  history: "historic", historical: "historic", houses: "house", bk: "brooklyn", bx: "bronx", si: "staten",
  uws: "upper west side", ues: "upper east side", les: "lower east side", fidi: "financial district", lic: "long island city",
};

export type Parsed = {
  words: string[];
  /** Days to check, with offset from today (0 = today). */
  days: { day: number; offset: number }[];
  window: [number, number] | null;
  at: number | null; // a specific minute ("at 3pm")
  openNow: boolean;
  nearMe: boolean;
  admission: AdmissionType | null;
  who: "everyone" | "nyc" | "nys" | null;
  category: string | null;
  summary: string[]; // human-readable pieces of what we understood
  hasTime: boolean;
};

const fmtMin = (m: number) => {
  const h = Math.floor(m / 60) % 24, mm = m % 60;
  return `${h % 12 === 0 ? 12 : h % 12}${mm ? ":" + String(mm).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`;
};

function dateLabel(offset: number, named = false) {
  if (offset === 0) return "today";
  if (offset === 1 && !named) return "tomorrow";
  const d = new Date(Date.now() + offset * 86400000);
  return d.toLocaleDateString("en-US", { timeZone: "America/New_York", weekday: "long", month: "short", day: "numeric" });
}

export function parseQuery(raw: string, now = new Date()): Parsed {
  const today = nycNow(now).day;
  let s = ` ${raw.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9:'&\s-]/g, " ")} `;
  const p: Parsed = { words: [], days: [], window: null, at: null, openNow: false, nearMe: false, admission: null, who: null, category: null, summary: [], hasTime: false };
  const take = (re: RegExp) => {
    const m = s.match(re);
    if (m) s = s.replace(re, " ");
    return m;
  };

  // Admission and who qualifies (before "free" is dropped as filler).
  if (take(/\b(pay[- ]what[- ]you[- ](wish|can|want)|pwyw|suggested( admission| donation)?|donation)\b/)) { p.admission = "Pay What You Wish"; p.summary.push("pay what you wish"); }
  else if (take(/\b(always|totally|completely|100%|fully) free\b/)) { p.admission = "Always Free"; p.summary.push("always free"); }
  if (take(/\b(for (everyone|anyone|tourists?|visitors?)|no residency|out[- ]of[- ]towners?)\b/)) { p.who = "everyone"; p.summary.push("free for everyone"); }
  else if (take(/\b(for |i live in |i'm in |as an? )?(ny|new york) state (residents?|resident)\b|\bnys residents?\b/)) { p.who = "nys"; p.summary.push("for NY State residents"); }
  else if (take(/\b(for |i live in |as an? )?(nyc|new york city) (residents?|locals?)\b|\bi live in (nyc|new york( city)?)\b|\bas a (local|new yorker)\b/)) { p.who = "nyc"; p.summary.push("for NYC residents"); }

  // Near me.
  if (take(/\b(near ?me|nearby|close ?by|closest|nearest|around ?me|walking distance|close to me)\b/)) { p.nearMe = true; }

  // Open right now.
  if (take(/\b(open )?(right now|now|currently open|open currently|at the moment)\b/)) { p.openNow = true; p.hasTime = true; p.summary.push("open now"); }

  // Days.
  let dayPhrase = "";
  let namedDay = false;
  let timeLabel = "";
  if (take(/\btonight\b/)) { p.days = [{ day: today, offset: 0 }]; p.window = PARTS.night.win; dayPhrase = "tonight"; }
  else if (take(/\b(today|this afternoon|this morning|this evening)\b/)?.[0]) {
    p.days = [{ day: today, offset: 0 }];
  } else if (take(/\btomorrow\b/)) { p.days = [{ day: (today + 1) % 7, offset: 1 }]; }
  else if (take(/\b(this |next )?weekends?\b/)) {
    for (const d of [6, 0]) { const off = (d - today + 7) % 7; p.days.push({ day: d, offset: off }); }
    if (today === 0) p.days = [{ day: 0, offset: 0 }]; // Sunday: rest of this weekend
    p.days.sort((a, b) => a.offset - b.offset);
    dayPhrase = "this weekend";
  } else {
    const m = s.match(/\b(this |next |on |coming )?(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)s?\b/);
    if (m) {
      s = s.replace(m[0], " ");
      const d = DAY_WORDS[m[2]];
      let off = (d - today + 7) % 7;
      if (m[1]?.trim() === "next" && off === 0) off = 7;
      p.days = [{ day: d, offset: off }];
      namedDay = true;
    }
  }
  // "this morning" etc. also set a part of day; plain part-of-day words too.
  const part = raw.toLowerCase().match(/\b(morning|afternoon|evening|night|late)\b/);
  if (part && !p.window) { p.window = PARTS[part[1]].win; timeLabel = ` ${PARTS[part[1]].label}`; }
  s = s.replace(/\b(morning|afternoon|evening|night|late|nights)\b/g, " ");

  // Explicit times: "after 6pm", "at 3", "around 7:30pm", "before noon".
  // Only count a number as a time when it has am/pm or a lead-in word, so "52nd street" isn't read as 52 o'clock.
  const t = [...s.matchAll(/\b(after|at|around|by|before|from)?\s*(noon|midnight|(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?)(?![a-z0-9])/g)]
    .find((x) => x[1] || x[5] || x[2] === "noon" || x[2] === "midnight");
  if (t) {
    let mins: number;
    if (t[2] === "noon") mins = 12 * 60;
    else if (t[2] === "midnight") mins = 24 * 60;
    else {
      let h = parseInt(t[3], 10);
      const mm = t[4] ? parseInt(t[4], 10) : 0;
      const ap = t[5]?.replace(/\./g, "");
      if (ap === "pm" && h < 12) h += 12;
      if (ap === "am" && h === 12) h = 0;
      if (!ap && h >= 1 && h <= 7) h += 12; // "after 6" means 6pm
      mins = h * 60 + mm;
    }
    if (mins <= 24 * 60) {
      s = s.replace(t[0], " ");
      if (t[1] === "after" || t[1] === "from") { p.window = [mins, 24 * 60]; timeLabel = ` after ${fmtMin(mins)}`; }
      else if (t[1] === "before" || t[1] === "by") { p.window = [0, mins]; timeLabel = ` before ${fmtMin(mins)}`; }
      else { p.at = mins; timeLabel = ` at ${fmtMin(mins)}`; }
    }
  }

  if ((p.window || p.at !== null) && !p.days.length) p.days = [{ day: today, offset: 0 }];
  if (p.days.length || p.window || p.at !== null) p.hasTime = true;

  // Time summary.
  if (p.days.length && !p.openNow) {
    const when = dayPhrase || p.days.map((d) => dateLabel(d.offset, namedDay)).join(" & ");
    p.summary.unshift(`open ${when}${dayPhrase === "tonight" ? "" : timeLabel}`);
  }

  // Categories.
  const cat: [RegExp, string][] = [
    [/\bgaller(y|ies)\b/, "Gallery"], [/\b(historic( sites?)?|history|historical|house museums?)\b/, "Historic Site"],
    [/\b(librar(y|ies)|archives?)\b/, "Library & Archive"], [/\b(gardens?|parks?|outdoors?|outside)\b/, "Garden & Park"],
  ];
  for (const [re, c] of cat) if (take(re)) { p.category = c; p.summary.push(c === "Gallery" ? "galleries" : c.toLowerCase()); break; }

  if (p.nearMe) p.summary.push("nearest to you");

  // Remaining words become a text search.
  p.words = s
    .split(/\s+/)
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter((w) => w && !FILLER.has(w) && !/^\d+$/.test(w))
    .flatMap((w) => (SYNONYMS[w] ?? w).split(" "));
  return p;
}

/** Is a museum open during the parsed time? Unknown hours never match a time search. */
export function matchesTime(hours: string, p: Parsed, now = new Date()): boolean {
  if (!p.hasTime) return true;
  const week = parseHours(hours);
  if (!week) return false;
  const { day: today, minutes } = nycNow(now);
  if (p.openNow) return week[today].some(([a, b]) => minutes >= a && minutes < b);
  return p.days.some(({ day, offset }) => {
    const ranges = week[day];
    if (p.at !== null) return ranges.some(([a, b]) => p.at! >= a && p.at! < b) && !(offset === 0 && p.at! < minutes);
    let [s, e] = p.window ?? [0, 24 * 60];
    if (offset === 0) s = Math.max(s, minutes); // today: only what's still ahead
    const need = Math.min(30, Math.max(0, e - s));
    return ranges.some(([a, b]) => Math.min(b, e) - Math.max(a, s) >= Math.max(need, 1));
  });
}

/** Hours for the searched day(s), for the card, e.g. "Fri 10am–9pm". */
export function hoursForDays(hours: string, p: Parsed): string | null {
  if (!p.hasTime || p.openNow) return null;
  const week = parseHours(hours);
  if (!week) return null;
  return p.days
    .map(({ day }) => `${DAY_SHORT[day]} ${week[day].length ? week[day].map(([a, b]) => `${fmtMin(a)}–${fmtMin(b)}`).join(", ") : "closed"}`)
    .join(" · ");
}

export const isNaturalQuery = (p: Parsed) => p.summary.length > 0 || p.nearMe;
export { DAY_NAMES };
