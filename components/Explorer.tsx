"use client";
import dynamic from "next/dynamic";
import { Fragment, useEffect, useMemo, useState } from "react";
import type { LatLngBounds } from "leaflet";
import type { Museum } from "@/lib/types";
import { BOROUGHS, CATEGORIES } from "@/lib/site";
import { isOpenNow } from "@/lib/hours";
import { hoursForDays, isNaturalQuery, matchesTime, parseQuery } from "@/lib/query";
import MuseumCard from "./MuseumCard";
import Newsletter from "./Newsletter";
import { useFavorites } from "./useFavorites";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <div className="map" /> });

type Who = "any" | "everyone" | "nyc" | "nys";
const WHO_OPTIONS: { v: Who; label: string }[] = [
  { v: "any", label: "Who gets in: all" },
  { v: "everyone", label: "Open to everyone" },
  { v: "nyc", label: "I live in NYC" },
  { v: "nys", label: "I live in NY State" },
];

function qualifies(m: Museum, who: Who) {
  const w = m.whoQualifies.toLowerCase();
  if (who === "any") return true;
  if (who === "everyone") return w === "everyone";
  if (who === "nys") return w === "everyone" || w.startsWith("ny state");
  return w === "everyone" || w.startsWith("ny state") || w.startsWith("nyc");
}

// The search box hint rotates through these, so visitors learn they can type plain questions.
const PLACEHOLDERS = ["What's free today near me", "What's free this Friday night", "Borough, neighborhood or museum"];

const SUGGESTIONS = ["Open now near me", "Free tonight", "This Friday night", "This weekend", "Galleries open Saturday"];

const km = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

export default function Explorer({ museums, lockedBorough }: { museums: Museum[]; lockedBorough?: string }) {
  const [q, setQ] = useState("");
  const [borough, setBorough] = useState(lockedBorough ?? "");
  const [admission, setAdmission] = useState("");
  const [category, setCategory] = useState("");
  const [openNow, setOpenNow] = useState(false);
  const [who, setWho] = useState<Who>("any");
  const [sort, setSort] = useState<"default" | "nearest">("default");
  const [loc, setLoc] = useState<[number, number] | null>(null);
  const [locError, setLocError] = useState("");
  const [follow, setFollow] = useState(true);
  const [bounds, setBounds] = useState<LatLngBounds | null>(null);
  const [desktop, setDesktop] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [hl, setHl] = useState<string | null>(null);
  const [tick, setNow] = useState(0);
  const [hint, setHint] = useState(0);
  const [focused, setFocused] = useState(false);

  // Searches started elsewhere on the page ("Near me", "See all open today") or from a link (?q=...).
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("q");
    if (fromUrl) setQ(fromUrl);
    const on = (e: Event) => {
      setQ(String((e as CustomEvent).detail || ""));
      document.getElementById("results")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener("nycfg:search", on);
    return () => window.removeEventListener("nycfg:search", on);
  }, []);

  // Rotate the placeholder every 3s; pause while the box is focused or has text.
  useEffect(() => {
    if (focused || q) return;
    const t = setInterval(() => setHint((h) => (h + 1) % PLACEHOLDERS.length), 3000);
    return () => clearInterval(t);
  }, [focused, q]);
  const fav = useFavorites();

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 901px)");
    const on = () => setDesktop(mq.matches);
    on();
    mq.addEventListener("change", on);
    const t = setInterval(() => setNow((n) => n + 1), 60_000); // refresh "Open now" filter each minute
    return () => { mq.removeEventListener("change", on); clearInterval(t); };
  }, []);

  // The search box understands plain language ("free this Friday night near me"); see lib/query.ts.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const parsed = useMemo(() => parseQuery(q), [q, tick]);
  const natural = isNaturalQuery(parsed);
  const byDistance = (sort === "nearest" || parsed.nearMe) && !!loc;

  // "near me" in the search box asks for location once.
  useEffect(() => {
    if (parsed.nearMe && !loc) locate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed.nearMe]);

  // Every filter except the map area. Pins show this set.
  const filtered = useMemo(() => {
    const { words } = parsed;
    return museums.filter((m) => {
      if (borough && m.borough !== borough) return false;
      if (admission && m.admissionType !== admission) return false;
      if (parsed.admission && m.admissionType !== parsed.admission) return false;
      if (category && m.category !== category) return false;
      if (parsed.category && m.category !== parsed.category) return false;
      if (!qualifies(m, who)) return false;
      if (parsed.who && !qualifies(m, parsed.who)) return false;
      if (openNow && isOpenNow(m.hours) !== true) return false;
      if (!matchesTime(m.hours, parsed)) return false;
      if (words.length) {
        const hay = `${m.name} ${m.neighborhood} ${m.borough} ${m.address} ${m.category} ${m.description}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
  }, [museums, parsed, borough, admission, category, who, openNow]);

  // The list follows the map area (desktop, when enabled), then sorts.
  const listed = useMemo(() => {
    let list = follow && desktop && bounds && !byDistance ? filtered.filter((m) => bounds.contains([m.lat, m.lng])) : filtered;
    if (byDistance && loc) list = [...list].sort((a, b) => km(loc, [a.lat, a.lng]) - km(loc, [b.lat, b.lng]));
    return list;
  }, [filtered, follow, desktop, bounds, byDistance, loc]);

  const fitKey = [q, borough, admission, category, who, openNow, byDistance ? loc?.join(",") : ""].join("|");
  const inArea = follow && desktop && bounds && !byDistance && listed.length !== filtered.length;
  const where = lockedBorough ? (lockedBorough === "Bronx" ? "the Bronx" : lockedBorough) : borough ? (borough === "Bronx" ? "the Bronx" : borough) : "NYC";
  const active = !!(q || (!lockedBorough && borough) || admission || category || openNow || who !== "any");

  function locate(then?: () => void) {
    setLocError("");
    if (!navigator.geolocation) { setLocError("Location isn't available in this browser."); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { setLoc([p.coords.latitude, p.coords.longitude]); then?.(); },
      () => setLocError("Allow location access to sort by distance."),
      { timeout: 10000, maximumAge: 300000 },
    );
  }

  function nearest(v: string) {
    if (v !== "nearest") { setSort("default"); return; }
    if (loc) setSort("nearest");
    else locate(() => setSort("nearest"));
  }

  function select(slug: string) {
    setHl(slug);
    document.getElementById(`card-${slug}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function clear() {
    setQ(""); if (!lockedBorough) setBorough(""); setAdmission(""); setCategory(""); setOpenNow(false); setWho("any");
  }

  return (
    <>
      <div className="filters" id="results">
        <div className="filters-inner" role="search">
          <div className="search">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7" fill="none" stroke="#1b1f3b" strokeWidth="2.5" /><path d="M16 16l5.5 5.5" stroke="#1b1f3b" strokeWidth="2.5" strokeLinecap="round" /></svg>
            <label htmlFor="q" className="sr-only">Search by museum, neighborhood, or plain language like “free this Friday night near me”</label>
            <input id="q" type="search" key={hint} className="rotating" placeholder={PLACEHOLDERS[hint]} value={q} onChange={(e) => setQ(e.target.value)}
              onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} autoComplete="off" />
          </div>
          {!lockedBorough && (
            <select aria-label="Borough" className={`select${borough ? " active" : ""}`} value={borough} onChange={(e) => setBorough(e.target.value)}>
              <option value="">All boroughs</option>
              {BOROUGHS.map((b) => <option key={b.slug} value={b.name}>{b.name}</option>)}
            </select>
          )}
          <select aria-label="Admission type" className={`select${admission ? " active" : ""}`} value={admission} onChange={(e) => setAdmission(e.target.value)}>
            <option value="">Any admission</option>
            <option value="Always Free">Always Free</option>
            <option value="Pay What You Wish">Pay What You Wish</option>
          </select>
          <select aria-label="Category" className={`select${category ? " active" : ""}`} value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select aria-label="Who qualifies" className={`select${who !== "any" ? " active" : ""}`} value={who} onChange={(e) => setWho(e.target.value as Who)}>
            {WHO_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.label}</option>)}
          </select>
          <button className="chip" aria-pressed={openNow} onClick={() => setOpenNow((v) => !v)}>
            <span className="dot" aria-hidden="true" /> Open now
          </button>
          {active && <button className="clear" onClick={clear}>Clear</button>}
        </div>
      </div>

      <div className={`split${showMap ? " show-map" : ""}`}>
        <div className="list-pane">
          <div className="result-head">
            <h2 aria-live="polite">
              <b>{listed.length}</b> free {listed.length === 1 ? "museum" : "museums"} {inArea ? "in this map area" : `in ${where}`}
            </h2>
            <label className="sort">
              Sort
              <select className="select" value={sort} onChange={(e) => nearest(e.target.value)}>
                <option value="default">Featured, then A–Z</option>
                <option value="nearest">Nearest to me</option>
              </select>
            </label>
          </div>
          {locError && <p className="muted" role="status" style={{ marginTop: -8, marginBottom: 12 }}>{locError}</p>}
          {natural ? (
            <div className="understood" role="status">
              <span>Showing museums</span>
              {parsed.summary.map((x) => <span key={x} className="u-chip">{x}</span>)}
              {parsed.words.length > 0 && <span className="u-chip">matching “{parsed.words.join(" ")}”</span>}
              <button className="u-clear" onClick={() => setQ("")} aria-label="Clear search">Clear</button>
              {parsed.hasTime && <p className="u-note">Places with irregular or by-appointment hours are left out of time searches. Holiday closures aren&apos;t included, so check before you go.</p>}
            </div>
          ) : !q && (
            <div className="suggest" aria-label="Search ideas">
              <span>Try</span>
              {SUGGESTIONS.map((x) => <button key={x} className="u-chip as-btn" onClick={() => setQ(x.toLowerCase())}>{x}</button>)}
            </div>
          )}
          {desktop && !byDistance && (
            <label className="map-follow">
              <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> Update the list when I move the map
            </label>
          )}
          {listed.length === 0 ? (
            <div className="empty">
              <p><strong>No museums match.</strong></p>
              <p>{inArea ? "Zoom out or move the map to see more." : parsed.hasTime ? "Nothing on the list is open then. Try another day or time." : "Try removing a filter."}</p>
              {active && <button className="btn ghost" onClick={clear}>Clear filters</button>}
            </div>
          ) : (
            <div className="cards">
              {listed.map((m, i) => (
                <Fragment key={m.slug}>
                  <MuseumCard
                    m={m} saved={fav.has(m.slug)} onToggleSave={fav.toggle} highlighted={hl === m.slug} onHover={setHl} eager={i < 2}
                    when={hoursForDays(m.hours, parsed)}
                    miles={byDistance && loc ? km(loc, [m.lat, m.lng]) * 0.621371 : null}
                  />
                  {i === 5 && <Newsletter />}
                </Fragment>
              ))}
            </div>
          )}
        </div>
        <div className="map-pane">
          <MapView museums={filtered} highlighted={hl} onSelect={select} onBoundsChange={setBounds} fitKey={fitKey} visible={desktop || showMap}
            user={loc} focus={byDistance ? listed.slice(0, 6) : null} />
        </div>
      </div>
      <button className="map-toggle" onClick={() => setShowMap((v) => !v)} aria-pressed={showMap}>
        {showMap ? "List" : "Map"}
      </button>
    </>
  );
}
