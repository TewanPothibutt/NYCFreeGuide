// "Free this weekend": the data behind /this-weekend/ and the weekly email (/this-weekend/email.html).
// Built at every publish; the daily refresh republishes the site, so the weekend rolls forward on its own.
import { getLibraries, getSystemNotices } from "./libraries";
import { parseHours } from "./hours";
import { getMuseums } from "./museums";
import { getShapeUp } from "./shapeup";
import type { Museum } from "./types";
import { SYSTEM_NAMES } from "./library-status";

const TZ = "America/New_York";
const DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type WDay = { iso: string; dow: number; name: string; short: string; label: string };
export type WMuseum = { m: Museum; slots: { day: WDay; text: string; late: boolean; close: number }[] };
export type WClass = { id: string; title: string; url: string; time: string; park: string; borough: string; category: string };
export type WeekendData = {
  days: WDay[];
  range: string; // "Nov 13–15"
  slug: string; // "2026-11-13", for UTM campaign names
  museums: WMuseum[];
  /** ~10 picks for the email: open Sat and Sun, with a photo, mixed boroughs, rotating week to week. */
  highlights: WMuseum[];
  lateNights: WMuseum[];
  classes: { day: WDay; list: WClass[]; picks: WClass[] }[];
  classTotal: number;
  libraryNotes: string[];
  generatedAt: string;
};

const nyIso = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
const dayOf = (iso: string): WDay => {
  const [y, m, d] = iso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { iso, dow, name: DAY[dow], short: DAY[dow].slice(0, 3), label: `${DAY[dow].slice(0, 3)}, ${MON[m - 1]} ${d}` };
};
const addDays = (iso: string, n: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

/** 600 -> "10am", 1290 -> "9:30pm" */
export const clock = (min: number) => {
  const h = Math.floor(min / 60) % 24, m = min % 60;
  return `${h % 12 === 0 ? 12 : h % 12}${m ? ":" + String(m).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`;
};

/** Friday-Sunday of this week (from Monday on, the coming weekend; on Sat/Sun, what's left of it). */
export function weekendDays(now = new Date()): WDay[] {
  const today = dayOf(nyIso(now));
  const start = today.dow === 0 || today.dow === 6 ? today.iso : addDays(today.iso, 5 - today.dow);
  const days: WDay[] = [];
  for (let iso = start; ; iso = addDays(iso, 1)) {
    days.push(dayOf(iso));
    if (dayOf(iso).dow === 0) break;
  }
  return days;
}

export async function getWeekend(now = new Date()): Promise<WeekendData> {
  const days = weekendDays(now);
  const [museums, shape, libraries, notices] = await Promise.all([getMuseums(), getShapeUp(), getLibraries(), getSystemNotices()]);

  const open: WMuseum[] = [];
  for (const m of museums) {
    const week = parseHours(m.hours);
    if (!week) continue; // free-text hours: can't tell which days, so leave it out
    const slots = days
      .filter((d) => week[d.dow].length)
      .map((d) => ({
        day: d,
        text: week[d.dow].map(([a, b]) => `${clock(a)}–${clock(b)}`).join(", "),
        late: week[d.dow].some(([, b]) => b >= 19 * 60),
        close: Math.max(...week[d.dow].map(([, b]) => b)),
      }));
    if (slots.length) open.push({ m, slots });
  }
  // Always-free first, then pay-what-you-wish; featured first within each (getMuseums is already featured, A-Z).
  open.sort((a, b) => (a.m.admissionType === b.m.admissionType ? 0 : a.m.admissionType === "Always Free" ? -1 : 1));

  const wanted = new Set(days.map((d) => d.iso));
  const classes = days.map((day) => ({
    day,
    picks: [] as WClass[],
    list: shape.classes
      .filter((c) => c.start.slice(0, 10) === day.iso && !c.canceled)
      .map((c) => ({
        id: c.id, title: c.title, url: c.url, park: c.park, borough: c.borough, category: c.category,
        time: `${clock(Number(c.start.slice(11, 13)) * 60 + Number(c.start.slice(14, 16)))}`,
      })),
  }));

  // Example classes for the email: in person, different parks and boroughs.
  for (const c of classes) {
    const seenPark = new Set<string>(), seenBoro = new Set<string>();
    const inPerson = c.list.filter((x) => x.borough !== "Online" && !/virtual/i.test(`${x.title} ${x.park}`));
    for (const pass of [true, false])
      for (const x of inPerson) {
        if (c.picks.length >= 3 || seenPark.has(x.park) || (pass && seenBoro.has(x.borough))) continue;
        c.picks.push(x); seenPark.add(x.park); seenBoro.add(x.borough);
      }
  }

  // Library closures on weekend days, grouped so "all 66 Queens branches" reads as one line.
  const groups = new Map<string, { system: keyof typeof SYSTEM_NAMES; note: string; dates: Set<string>; names: Set<string> }>();
  for (const l of libraries) {
    for (const c of l.closures) {
      const hit = [...wanted].filter((iso) => c.start <= iso && iso <= c.end);
      if (!hit.length) continue;
      const key = `${l.system}|${c.note}`;
      const g = groups.get(key) ?? { system: l.system, note: c.note, dates: new Set(), names: new Set() };
      hit.forEach((d) => g.dates.add(d));
      g.names.add(l.name);
      groups.set(key, g);
    }
  }
  const total = (s: string) => libraries.filter((l) => l.system === s).length;
  const libraryNotes = [...groups.values()].map((g) => {
    const when = [...g.dates].sort().map((d) => dayOf(d).label).join(" and ");
    const who = g.names.size === total(g.system) ? `All ${SYSTEM_NAMES[g.system]} branches` : g.names.size > 3 ? `${g.names.size} ${SYSTEM_NAMES[g.system]} branches` : [...g.names].join(", ");
    return `${who}: ${g.note.replace(/^Closed for /, "closed for ")} (${when}).`;
  });
  for (const n of notices) libraryNotes.push(`${n.title}: ${n.text}`);

  // Email highlights: weekend-friendly, photo, round-robin across boroughs, starting point rotated by week.
  const weekNo = Math.floor(Date.parse(days[0].iso) / (7 * 86400000));
  const pool = open.filter((w) => w.m.photoUrl && w.slots.some((s) => s.day.dow === 6) && w.slots.some((s) => s.day.dow === 0));
  const byBoro = new Map<string, WMuseum[]>();
  for (const w of pool) byBoro.set(w.m.borough, [...(byBoro.get(w.m.borough) ?? []), w]);
  const queues = [...byBoro.values()].map((q) => { const k = weekNo % q.length; return [...q.slice(k), ...q.slice(0, k)]; });
  const highlights: WMuseum[] = [];
  while (highlights.length < 10 && queues.some((q) => q.length)) for (const q of queues) if (q.length && highlights.length < 10) highlights.push(q.shift()!);

  const first = days[0], last = days[days.length - 1];
  const [, m1, d1] = first.iso.split("-").map(Number), [, m2, d2] = last.iso.split("-").map(Number);
  return {
    days,
    range: first.iso === last.iso ? `${MON[m1 - 1]} ${d1}` : m1 === m2 ? `${MON[m1 - 1]} ${d1}–${d2}` : `${MON[m1 - 1]} ${d1} – ${MON[m2 - 1]} ${d2}`,
    slug: first.iso,
    museums: open,
    highlights,
    lateNights: open.filter((w) => w.slots.some((s) => s.late))
      .sort((a, b) => Math.max(...b.slots.map((s) => s.close)) - Math.max(...a.slots.map((s) => s.close))),
    classes,
    classTotal: classes.reduce((n, c) => n + c.list.length, 0),
    libraryNotes,
    generatedAt: now.toISOString(),
  };
}
