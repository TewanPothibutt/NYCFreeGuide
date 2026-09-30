"use client";
import dynamic from "next/dynamic";
import { Fragment, useEffect, useMemo, useState } from "react";
import type { LatLngBounds } from "leaflet";
import type { Museum } from "@/lib/types";
import { BOROUGHS, CATEGORIES } from "@/lib/site";
import { isOpenNow } from "@/lib/hours";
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
  const [, setNow] = useState(0);
  const fav = useFavorites();

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 901px)");
    const on = () => setDesktop(mq.matches);
    on();
    mq.addEventListener("change", on);
    const t = setInterval(() => setNow((n) => n + 1), 60_000); // refresh "Open now" filter each minute
    return () => { mq.removeEventListener("change", on); clearInterval(t); };
  }, []);

  // Every filter except the map area. Pins show this set.
  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return museums.filter((m) => {
      if (borough && m.borough !== borough) return false;
      if (admission && m.admissionType !== admission) return false;
      if (category && m.category !== category) return false;
      if (!qualifies(m, who)) return false;
      if (openNow && isOpenNow(m.hours) !== true) return false;
      if (words.length) {
        const hay = `${m.name} ${m.neighborhood} ${m.borough} ${m.address} ${m.category}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
  }, [museums, q, borough, admission, category, who, openNow]);

  // The list follows the map area (desktop, when enabled), then sorts.
  const listed = useMemo(() => {
    let list = follow && desktop && bounds ? filtered.filter((m) => bounds.contains([m.lat, m.lng])) : filtered;
    if (sort === "nearest" && loc) list = [...list].sort((a, b) => km(loc, [a.lat, a.lng]) - km(loc, [b.lat, b.lng]));
    return list;
  }, [filtered, follow, desktop, bounds, sort, loc]);

  const fitKey = [q, borough, admission, category, who, openNow].join("|");
  const inArea = follow && desktop && bounds && listed.length !== filtered.length;
  const where = lockedBorough ? (lockedBorough === "Bronx" ? "the Bronx" : lockedBorough) : borough ? (borough === "Bronx" ? "the Bronx" : borough) : "NYC";
  const active = !!(q || (!lockedBorough && borough) || admission || category || openNow || who !== "any");

  function nearest(v: string) {
    if (v !== "nearest") { setSort("default"); return; }
    setLocError("");
    if (!navigator.geolocation) { setLocError("Location isn't available in this browser."); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { setLoc([p.coords.latitude, p.coords.longitude]); setSort("nearest"); setFollow(false); },
      () => setLocError("Allow location access to sort by distance."),
      { timeout: 10000, maximumAge: 300000 },
    );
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
      <div className="filters">
        <div className="filters-inner" role="search">
          <div className="search">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7" fill="none" stroke="#1b1f3b" strokeWidth="2.5" /><path d="M16 16l5.5 5.5" stroke="#1b1f3b" strokeWidth="2.5" strokeLinecap="round" /></svg>
            <label htmlFor="q" className="sr-only">Search by borough, neighborhood or museum name</label>
            <input id="q" type="search" placeholder="Borough, neighborhood or museum" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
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
              {listed.length} free {listed.length === 1 ? "museum" : "museums"} {inArea ? "in this map area" : `in ${where}`}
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
          {desktop && (
            <label className="map-follow">
              <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> Update the list when I move the map
            </label>
          )}
          {listed.length === 0 ? (
            <div className="empty">
              <p><strong>No museums match.</strong></p>
              <p>{inArea ? "Zoom out or move the map to see more." : "Try removing a filter."}</p>
              {active && <button className="btn ghost" onClick={clear}>Clear filters</button>}
            </div>
          ) : (
            <div className="cards">
              {listed.map((m, i) => (
                <Fragment key={m.slug}>
                  <MuseumCard m={m} saved={fav.has(m.slug)} onToggleSave={fav.toggle} highlighted={hl === m.slug} onHover={setHl} eager={i < 2} />
                  {i === 5 && <Newsletter />}
                </Fragment>
              ))}
            </div>
          )}
        </div>
        <div className="map-pane">
          <MapView museums={filtered} highlighted={hl} onSelect={select} onBoundsChange={setBounds} fitKey={fitKey} visible={desktop || showMap} />
        </div>
      </div>
      <button className="map-toggle" onClick={() => setShowMap((v) => !v)} aria-pressed={showMap}>
        {showMap ? "List" : "Map"}
      </button>
    </>
  );
}
