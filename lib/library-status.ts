// Library status for "right now" in New York. Runs in the browser so static pages stay current between rebuilds.
import { isOpenNow, nycNow, parseHours } from "./hours";
import type { Library } from "./types";

const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const SYSTEM_NAMES = { NYPL: "New York Public Library", BPL: "Brooklyn Public Library", QPL: "Queens Public Library" } as const;

/** YYYY-MM-DD in New York. */
export function nycDate(date = new Date(), offsetDays = 0) {
  const d = new Date(date.getTime() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export const isTempClosed = (l: Library, date = new Date()) => l.status === "closed" && (!l.closedUntil || nycDate(date) < l.closedUntil);

export const closureOn = (l: Library, iso: string) => l.closures.find((c) => c.start <= iso && iso <= c.end) ?? null;

export type LibState =
  | { kind: "temp"; label: string }
  | { kind: "closedDay"; label: string; note: string }
  | { kind: "unknown"; label: string }
  | { kind: "open"; label: string }
  | { kind: "closed"; label: string };

const fmt = (min: number) => {
  const h = Math.floor(min / 60) % 24, m = min % 60;
  return `${h % 12 === 0 ? 12 : h % 12}${m ? ":" + String(m).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`;
};

export function libraryState(l: Library, date = new Date()): LibState {
  if (isTempClosed(l, date)) return { kind: "temp", label: "Temporarily closed" };
  const c = closureOn(l, nycDate(date));
  if (c) return { kind: "closedDay", label: "Closed today", note: c.note };
  const { day, minutes } = nycNow(date);
  if (l.unconfirmedDays.includes(SHORT[day])) return { kind: "unknown", label: "Check today's hours" };
  const open = isOpenNow(l.hours, date);
  if (open === null) return { kind: "unknown", label: "Check hours" };
  if (open) {
    const r = parseHours(l.hours)?.[day].find(([a, b]) => minutes >= a && minutes < b);
    return { kind: "open", label: r ? `Open now · until ${fmt(r[1])}` : "Open now" };
  }
  const next = parseHours(l.hours)?.[day].find(([a]) => a > minutes);
  return { kind: "closed", label: next ? `Closed · opens ${fmt(next[0])}` : "Closed now" };
}

/** Today's hours as text, e.g. "10am–6pm", "Closed", or null when unconfirmed. */
export function todayHours(l: Library, date = new Date()): string | null {
  if (isTempClosed(l, date)) return null;
  if (closureOn(l, nycDate(date))) return "Closed today";
  const { day } = nycNow(date);
  if (l.unconfirmedDays.includes(SHORT[day])) return null;
  const r = parseHours(l.hours)?.[day];
  if (!r) return null;
  return r.length ? r.map(([a, b]) => `${fmt(a)}–${fmt(b)}`).join(", ") : "Closed today";
}

export const libPlace = (l: Library) => [l.neighborhood, l.borough].filter(Boolean).join(" · ");
export const libDirections = (l: Library) =>
  `https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${encodeURIComponent(`${l.name}, ${l.address}`)}`;

/** Card/page blurb: the library's own words, or a plain factual line when it has none. */
export const libBlurb = (l: Library) =>
  l.description || `A ${SYSTEM_NAMES[l.system]} branch${l.neighborhood ? ` in ${l.neighborhood}` : ""} with books, free Wi-Fi, computers and programs for all ages.`;

/** The gray box: how to use the library, or the closure notice. */
export const libAccessNote = (l: Library) =>
  l.status === "closed" ? l.statusNote || "Temporarily closed."
    : "Free to walk in, read, sit and work, and use the Wi-Fi. Borrowing needs a free library card.";

/** Favorites key, kept apart from museum slugs. */
export const libFavKey = (slug: string) => `lib:${slug}`;
