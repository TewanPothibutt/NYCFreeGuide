// Hours column format: "Wed-Sun 11:00-18:00; Mon Closed; Fri 11:00-14:00, 16:00-20:00"
// Anything that doesn't match is treated as free text: shown as-is, and "Open now" is hidden.

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type WeekHours = [number, number][][]; // index 0 = Sunday; ranges in minutes after midnight

const dayIdx = (d: string) => DAYS.findIndex((x) => x.toLowerCase() === d.toLowerCase());
const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

export function parseHours(text: string): WeekHours | null {
  if (!text.trim()) return null;
  const week: WeekHours = [[], [], [], [], [], [], []];
  for (const seg of text.split(";").map((s) => s.trim()).filter(Boolean)) {
    const m = seg.match(/^([A-Za-z]{3}(?:\s*-\s*[A-Za-z]{3})?(?:\s*,\s*[A-Za-z]{3}(?:\s*-\s*[A-Za-z]{3})?)*)\s+(.+)$/);
    if (!m) return null;
    const days: number[] = [];
    for (const part of m[1].split(",")) {
      const [a, b] = part.split("-").map((s) => dayIdx(s.trim()));
      if (a < 0 || (b !== undefined && b < 0)) return null;
      if (b === undefined) days.push(a);
      else for (let i = a; ; i = (i + 1) % 7) { days.push(i); if (i === b) break; }
    }
    if (/^closed$/i.test(m[2].trim())) continue;
    const ranges: [number, number][] = [];
    for (const r of m[2].split(",")) {
      const t = r.trim().match(/^(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/);
      if (!t) return null;
      ranges.push([toMin(t[1]), toMin(t[2])]);
    }
    for (const d of days) week[d].push(...ranges);
  }
  return week;
}

/** Current day-of-week and minutes in New York, regardless of the visitor's timezone. */
export function nycNow(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(date);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { day: dayIdx(get("weekday")), minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

/** true/false when hours are known; null when unknown (tag hidden). */
export function isOpenNow(text: string, date = new Date()): boolean | null {
  const week = parseHours(text);
  if (!week) return null;
  const { day, minutes } = nycNow(date);
  return week[day].some(([a, b]) => minutes >= a && minutes < b);
}

const fmtTime = (min: number) => {
  const h = Math.floor(min / 60), m = min % 60;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? ":" + String(m).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`;
};
const fmtRanges = (r: [number, number][]) => (r.length ? r.map(([a, b]) => `${fmtTime(a)}–${fmtTime(b)}`).join(", ") : "Closed");

/** Full week, Monday first, for museum pages. */
export function weekRows(text: string): { day: string; hours: string; idx: number }[] | null {
  const week = parseHours(text);
  if (!week) return null;
  return [1, 2, 3, 4, 5, 6, 0].map((i) => ({ day: DAY_NAMES[i], hours: fmtRanges(week[i]), idx: i }));
}

/** Compact summary for cards, e.g. "Wed–Sun 11am–6pm". */
export function summarizeHours(text: string): string {
  const week = parseHours(text);
  if (!week) return text;
  const order = [1, 2, 3, 4, 5, 6, 0];
  const groups: { days: number[]; label: string }[] = [];
  for (const i of order) {
    const label = fmtRanges(week[i]);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.days.push(i);
    else groups.push({ days: [i], label });
  }
  // Join a run that wraps past Sunday into Monday, e.g. "Thu–Mon".
  if (groups.length > 1 && groups[0].label === groups[groups.length - 1].label) {
    const tail = groups.pop()!;
    groups[0].days = [...tail.days, ...groups[0].days];
  }
  return groups
    .filter((g) => g.label !== "Closed")
    .map((g) => {
      const a = DAYS[g.days[0]], b = DAYS[g.days[g.days.length - 1]];
      return `${g.days.length === 1 ? a : g.days.length === 7 ? "Daily" : `${a}–${b}`} ${g.label}`;
    })
    .join(" · ");
}

/** schema.org openingHoursSpecification */
export function openingHoursSpec(text: string) {
  const week = parseHours(text);
  if (!week) return undefined;
  const spec: { "@type": string; dayOfWeek: string; opens: string; closes: string }[] = [];
  const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  week.forEach((ranges, i) =>
    ranges.forEach(([a, b]) =>
      spec.push({ "@type": "OpeningHoursSpecification", dayOfWeek: `https://schema.org/${DAY_NAMES[i]}`, opens: hhmm(a), closes: hhmm(b) }),
    ),
  );
  return spec;
}
