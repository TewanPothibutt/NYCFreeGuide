"use client";
import dynamic from "next/dynamic";
import { Fragment, useEffect, useMemo, useState } from "react";
import type { ClassCategory, FitnessClass, ShapeUpData } from "@/lib/shapeup-types";
import { classFavKey } from "@/lib/shapeup-types";
import { BOROUGHS } from "@/lib/site";
import { useFavorites } from "./useFavorites";
import CalendarButtons from "./CalendarButtons";
import ShareButton from "./ShareButton";
import { SupportCard } from "./Support";
import { SITE_URL } from "@/lib/site";
import type { CalEvent } from "@/lib/calendar";
import type { ClassPlace } from "./ShapeUpMap";

const ShapeUpMap = dynamic(() => import("./ShapeUpMap"), { ssr: false, loading: () => <div className="map" /> });

const TZ = "America/New_York";
const PAGE = 30;
const CATS: ClassCategory[] = ["Yoga", "Dance fitness", "Strength & cardio"];
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const TILE: Record<ClassCategory, { cls: string; words: string }> = {
  Yoga: { cls: "yoga", words: "Find flow." },
  "Dance fitness": { cls: "dance", words: "Get moving." },
  "Strength & cardio": { cls: "strong", words: "Get strong." },
};

/** Dates and times in the data are already New York local, so read them straight from the ISO string. */
const dayKey = (iso: string) => iso.slice(0, 10);
const hourOf = (iso: string) => Number(iso.slice(11, 13));
const weekday = (key: string) => new Date(`${key}T12:00:00Z`).getUTCDay();
const nyToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
function clock(iso: string) {
  const h = hourOf(iso), m = iso.slice(14, 16);
  return { t: `${h % 12 || 12}:${m}`, ap: h < 12 ? "am" : "pm" };
}
function timeRange(c: FitnessClass) {
  const a = clock(c.start), b = clock(c.end);
  return a.ap === b.ap ? `${a.t}–${b.t} ${b.ap} ET` : `${a.t} ${a.ap}–${b.t} ${b.ap} ET`;
}
const placeKey = (c: FitnessClass) => (c.lat == null ? "" : `${c.lat.toFixed(5)},${c.lng!.toFixed(5)}`);
/** Calendar entry for one class: the free window, what to bring, address and a link back (no subway directions). */
function classEvent(c: FitnessClass, desc: string): CalEvent {
  const where = [c.park, c.room !== c.park ? c.room : "", c.address, c.borough, "NY"].filter(Boolean).join(", ");
  const details = [
    `Free Shape Up NYC class (NYC Parks), ${timeRange(c)}. Check the class page for age limits or sign-up rules.`,
    desc,
    `Address: ${where}`,
    `Class page: ${c.url}`,
    `Find more free classes: ${SITE_URL}/shape-up-nyc/`,
  ].join("\n\n");
  return { uid: `shapeup-${c.id}`, title: `${c.title} (free, Shape Up NYC)`, start: c.start, end: c.end, location: where, details, url: c.url };
}
const shortDate = (key: string) => `${MONTHS[Number(key.slice(5, 7)) - 1].slice(0, 3)} ${Number(key.slice(8, 10))}`;

export default function ShapeUpExplorer({ data }: { data: ShapeUpData }) {
  const [q, setQ] = useState("");
  const [borough, setBorough] = useState("");
  const [day, setDay] = useState("");
  const [time, setTime] = useState("");
  const [date, setDate] = useState("");
  const [cat, setCat] = useState<ClassCategory | "">("");
  const [today, setToday] = useState<string | null>(null);
  const [nowIso, setNowIso] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [selected, setSelected] = useState<string | null>(null);
  const [hl, setHl] = useState<string | null>(null);
  const [desktop, setDesktop] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const fav = useFavorites();

  useEffect(() => {
    const tick = () => {
      setToday(nyToday());
      // "YYYY-MM-DDTHH:MM" in New York, comparable with the class ISO strings' local part.
      const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour12: false, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(new Date()).map((x) => [x.type, x.value]));
      setNowIso(`${p.year}-${p.month}-${p.day}T${p.hour === "24" ? "00" : p.hour}:${p.minute}`);
    };
    tick();
    const t = setInterval(tick, 60_000);
    const mq = window.matchMedia("(min-width: 901px)");
    const on = () => setDesktop(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => { clearInterval(t); mq.removeEventListener("change", on); };
  }, []);

  // Classes that haven't ended yet (before hydration, everything in the file).
  const upcoming = useMemo(() => (nowIso ? data.classes.filter((c) => c.end.slice(0, 16) > nowIso) : data.classes), [data.classes, nowIso]);

  const matchesBase = (c: FitnessClass) => {
    if (borough && c.borough !== borough) return false;
    if (day && String(weekday(dayKey(c.start))) !== day) return false;
    if (time) {
      const h = hourOf(c.start);
      if (time === "morning" && h >= 12) return false;
      if (time === "afternoon" && (h < 12 || h >= 17)) return false;
      if (time === "evening" && h < 17) return false;
    }
    if (q) {
      const hay = `${c.title} ${c.park} ${c.room} ${c.address} ${c.borough} ${data.descriptions[c.d]}`.toLowerCase();
      if (!q.toLowerCase().split(/\s+/).filter(Boolean).every((w) => hay.includes(w))) return false;
    }
    return true;
  };

  const base = useMemo(() => upcoming.filter((c) => matchesBase(c) && (!cat || c.category === cat)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [upcoming, q, borough, day, time, cat]);
  const filtered = useMemo(() => (date ? base.filter((c) => dayKey(c.start) === date) : base), [base, date]);

  // Quick date chips: the next few days that have classes under the current filters.
  const chips = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of base) counts.set(dayKey(c.start), (counts.get(dayKey(c.start)) ?? 0) + 1);
    return [...counts.entries()].slice(0, 4);
  }, [base]);

  useEffect(() => { setShown(PAGE); setSelected(null); }, [q, borough, day, time, cat, date]);

  const visible = filtered.slice(0, shown);
  const groups = useMemo(() => {
    const g: { key: string; items: FitnessClass[] }[] = [];
    for (const c of visible) {
      const k = dayKey(c.start);
      if (g.at(-1)?.key !== k) g.push({ key: k, items: [] });
      g.at(-1)!.items.push(c);
    }
    return g;
  }, [visible]);

  // One pin per venue. Venues of the classes on screen get numbers in list order.
  const places = useMemo(() => {
    const byKey = new Map<string, ClassPlace>();
    let n = 0;
    for (const c of visible) {
      const k = placeKey(c);
      if (!k || c.canceled) continue;
      if (!byKey.has(k)) byKey.set(k, { key: k, lat: c.lat!, lng: c.lng!, name: c.park, borough: c.borough, n: ++n, classes: [] });
    }
    for (const c of filtered) {
      const k = placeKey(c);
      if (!k || c.canceled) continue;
      if (!byKey.has(k)) byKey.set(k, { key: k, lat: c.lat!, lng: c.lng!, name: c.park, borough: c.borough, n: 0, classes: [] });
      const p = byKey.get(k)!;
      if (p.classes.length < 4) p.classes.push({ title: c.title, when: `${DAYS[weekday(dayKey(c.start))].slice(0, 3)} ${shortDate(dayKey(c.start))} · ${timeRange(c)}`, url: c.url });
    }
    return [...byKey.values()];
  }, [visible, filtered]);
  // Ko-fi card goes after the 5th class shown (or the last one, if at least 3 are shown).
  const supportAfter = useMemo(() => {
    const all = groups.flatMap((g) => g.items);
    return all.length >= 3 ? all[Math.min(4, all.length - 1)].id : null;
  }, [groups]);
  const numberOf = useMemo(() => new Map(places.map((p) => [p.key, p.n])), [places]);

  const active = !!(q || borough || day || time || date || cat);
  const online = filtered.filter((c) => c.borough === "Online").length;
  const lastDay = data.classes.at(-1) ? dayKey(data.classes.at(-1)!.start) : "";
  const fitKey = [q, borough, day, time, date, cat, shown].join("|");

  function reset() { setQ(""); setBorough(""); setDay(""); setTime(""); setDate(""); setCat(""); }
  function showOnMap(c: FitnessClass) {
    setSelected(placeKey(c));
    if (!desktop) setShowMap(true);
    else document.getElementById("su-map")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
  const longDay = (key: string) => (
    <>{MONTHS[Number(key.slice(5, 7)) - 1]} {Number(key.slice(8, 10))} <span className="soft">/ {DAYS[weekday(key)]}</span> <small>{key.slice(0, 4)}</small></>
  );

  return (
    <section className="su-find" id="classes">
      <div className="su-find-head">
        <div>
          <h2>Find your way to move.</h2>
          <p className="muted">A little movement. A whole new routine.</p>
        </div>
        <a href={data.source} target="_blank" rel="noopener noreferrer" className="btn ghost">Full schedule ↗</a>
      </div>

      <div className="su-filters" role="search">
        <div className="search su-search">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7" fill="none" stroke="#1b1f3b" strokeWidth="2.5" /><path d="M16 16l5.5 5.5" stroke="#1b1f3b" strokeWidth="2.5" strokeLinecap="round" /></svg>
          <label htmlFor="suq" className="sr-only">Search a class or location</label>
          <input id="suq" type="search" placeholder="Search a class or location…" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
        </div>
        <select aria-label="Borough" className={`su-select${borough ? " active" : ""}`} value={borough} onChange={(e) => setBorough(e.target.value)}>
          <option value="">All boroughs</option>
          {BOROUGHS.map((b) => <option key={b.slug} value={b.name}>{b.name}</option>)}
          <option value="Online">Online (virtual)</option>
        </select>
        <select aria-label="Day of the week" className={`su-select${day ? " active" : ""}`} value={day} onChange={(e) => setDay(e.target.value)}>
          <option value="">Any day</option>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => <option key={d} value={d}>{DAYS[d]}s</option>)}
        </select>
        <select aria-label="Time of day" className={`su-select${time ? " active" : ""}`} value={time} onChange={(e) => setTime(e.target.value)}>
          <option value="">Any time</option>
          <option value="morning">Morning (before noon)</option>
          <option value="afternoon">Afternoon (noon–5 pm)</option>
          <option value="evening">Evening (after 5 pm)</option>
        </select>
      </div>

      <div className="su-dates">
        <span className="su-dates-label">Choose a date</span>
        <div className="su-date-chips">
          <button className="su-date" aria-pressed={!date} onClick={() => setDate("")}>
            All dates<small>{base.length.toLocaleString()} classes</small>
          </button>
          {chips.map(([k, n]) => (
            <button key={k} className="su-date" aria-pressed={date === k} onClick={() => setDate(date === k ? "" : k)}>
              {k === today ? "Today" : shortDate(k)}<small>{DAYS[weekday(k)].slice(0, 3)} · {n} {n === 1 ? "class" : "classes"}</small>
            </button>
          ))}
        </div>
        <label className="su-pick">
          <span>Pick a date</span>
          <input type="date" value={date} min={today ?? undefined} max={lastDay} onChange={(e) => setDate(e.target.value)} />
        </label>
        <button className="su-clear-date" onClick={() => setDate("")} disabled={!date}>Clear date</button>
        <span className="su-dates-note">New York time</span>
      </div>

      <div className="su-cats" role="group" aria-label="Class type">
        <button className="su-cat" aria-pressed={!cat} onClick={() => setCat("")}>All classes</button>
        {CATS.map((c) => <button key={c} className="su-cat" aria-pressed={cat === c} onClick={() => setCat(cat === c ? "" : c)}>{c}</button>)}
      </div>

      <p className="su-notice">
        <b>From NYC Parks</b> · {data.classes.length.toLocaleString()} free Shape Up NYC classes listed through {lastDay ? `${MONTHS[Number(lastDay.slice(5, 7)) - 1]} ${Number(lastDay.slice(8, 10))}, ${lastDay.slice(0, 4)}` : "the coming months"}.
        Schedules can change, so confirm on NYC Parks before you go.
      </p>

      <div className="su-count">
        <span aria-live="polite"><b>{filtered.length.toLocaleString()} {filtered.length === 1 ? "class" : "classes"}</b> {date ? `on ${shortDate(date)}` : "coming up"}{online > 0 && <span className="muted-inline"> · {online} online</span>}</span>
        {active && <button className="su-reset" onClick={reset}>Reset filters</button>}
      </div>

      <div className={`su-split${showMap ? " show-map" : ""}`}>
        <div className="su-list">
          {filtered.length === 0 ? (
            <div className="empty">
              <p><strong>No classes match.</strong></p>
              <p>Try another day, time or borough.</p>
              {active && <button className="btn ghost" onClick={reset}>Reset filters</button>}
            </div>
          ) : (
            groups.map((g) => (
              <div key={g.key} className="su-day">
                <h3 className="su-day-head">{longDay(g.key)}</h3>
                {g.items.map((c) => {
                  const support = c.id === supportAfter;
                  const tile = TILE[c.category];
                  const n = numberOf.get(placeKey(c));
                  const saved = fav.has(classFavKey(c.id));
                  return (
                    <Fragment key={c.id}>
                    <article className={`su-card${hl && hl === placeKey(c) ? " hl" : ""}${c.canceled ? " canceled" : ""}`}
                      onMouseEnter={() => setHl(placeKey(c))} onMouseLeave={() => setHl(null)}>
                      <div className={`su-tile ${tile.cls}`} aria-hidden="true">
                        <span className="su-tile-kicker">Shape Up NYC</span>
                        <span className="su-tile-arrow">↗</span>
                        <span className="su-tile-words">{tile.words}</span>
                      </div>
                      <div className="su-card-body">
                        <div className="su-card-top">
                          <span className="su-src"><i aria-hidden="true">✳</i>NYC Parks · Shape Up NYC</span>
                          {c.canceled ? <span className="su-free su-canceled">Canceled</span> : <span className="su-free">Free</span>}
                        </div>
                        <h4><a href={c.url} target="_blank" rel="noopener noreferrer">{c.title}</a></h4>
                        <p className="su-meta"><span aria-hidden="true">◷</span> {timeRange(c)}</p>
                        <p className="su-meta"><span aria-hidden="true">⌖</span> {[c.park, c.room !== c.park ? c.room : "", c.borough].filter(Boolean).join(" · ")}
                          {c.accessible && <span className="su-acc" title="Accessible location"> · ♿︎ Accessible</span>}</p>
                        <p className="su-desc">{data.descriptions[c.d]}</p>
                        <div className="su-card-actions">
                          {c.canceled ? <span className="su-maplink muted-inline">Canceled by NYC Parks</span> : c.lat != null ? (
                            <button className="su-maplink" onClick={() => showOnMap(c)}>↗ Show on map{n ? <span className="su-num">{n}</span> : null}</button>
                          ) : <span className="su-maplink muted-inline">Online class</span>}
                          {!c.canceled && <CalendarButtons event={classEvent(c, data.descriptions[c.d])} kind="class" />}
                          <ShareButton className="su-save" path="/shape-up-nyc/" title={`${c.title}: free class`} text={`Free ${c.title} class, ${DAYS[weekday(dayKey(c.start))]} ${shortDate(dayKey(c.start))} ${timeRange(c)} at ${c.park}`} kind="class" id={c.id} />
                          <button className="su-save" aria-pressed={saved} onClick={() => fav.toggle(classFavKey(c.id))}
                            aria-label={saved ? `Remove ${c.title} from saved` : `Save ${c.title}`}>
                            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg>
                            {saved ? "Saved" : "Save"}
                          </button>
                        </div>
                      </div>
                    </article>
                    {support && (
                      <SupportCard kicker="Community supported" title="Free fitness across NYC. No membership fees."
                        text="NYCFreeGuide has no ads and no paywalls. If this helped you find a free yoga, Zumba or strength class this week, consider buying the guide a boba." />
                    )}
                    </Fragment>
                  );
                })}
              </div>
            ))
          )}
          {filtered.length > shown && (
            <button className="btn ghost su-more" onClick={() => setShown((s) => s + PAGE)}>
              Show more classes <span className="muted-inline">({(filtered.length - shown).toLocaleString()} more)</span>
            </button>
          )}
        </div>
        <aside className="su-map-card" id="su-map">
          <div className="su-map-head">
            <b>Find a class on the map</b>
            <button className="su-reset" onClick={() => setSelected(null)}>Show all results</button>
          </div>
          <div className="su-map-box">
            <ShapeUpMap places={places} selected={selected} highlighted={hl} onSelect={setSelected} fitKey={fitKey} visible={desktop || showMap} />
          </div>
        </aside>
      </div>
      <button className="map-toggle" onClick={() => setShowMap((v) => !v)} aria-pressed={showMap}>{showMap ? "List" : "Map"}</button>
    </section>
  );
}
