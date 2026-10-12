"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import type { LatLngBounds } from "leaflet";
import type { Library, LibrarySystem } from "@/lib/types";
import { BOROUGHS } from "@/lib/site";
import { libraryState } from "@/lib/library-status";
import LibraryCard from "./LibraryCard";
import type { MapItem } from "./MapView";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <div className="map" /> });

const km = (a: [number, number], b: [number, number]) => {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

const LEGEND = [{ label: "Library", color: "var(--lib)" }, { label: "Temporarily closed", color: "var(--lib-closed)" }];

export default function LibraryExplorer({ libraries, lockedBorough }: { libraries: Library[]; lockedBorough?: string }) {
  const [q, setQ] = useState("");
  const [borough, setBorough] = useState(lockedBorough ?? "");
  const [system, setSystem] = useState<LibrarySystem | "">("");
  const [openNow, setOpenNow] = useState(false);
  const [hideClosed, setHideClosed] = useState(false);
  const [sort, setSort] = useState<"az" | "nearest">("az");
  const [loc, setLoc] = useState<[number, number] | null>(null);
  const [locError, setLocError] = useState("");
  const [follow, setFollow] = useState(true);
  const [bounds, setBounds] = useState<LatLngBounds | null>(null);
  const [desktop, setDesktop] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [hl, setHl] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get("q");
    if (fromUrl) setQ(fromUrl);
    const mq = window.matchMedia("(min-width: 901px)");
    const on = () => setDesktop(mq.matches);
    on();
    mq.addEventListener("change", on);
    const t = setInterval(() => setTick((n) => n + 1), 60_000);
    const near = () => nearest("nearest");
    window.addEventListener("nycfg:libs-near", near);
    return () => { mq.removeEventListener("change", on); clearInterval(t); window.removeEventListener("nycfg:libs-near", near); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    return libraries.filter((l) => {
      if (borough && l.borough !== borough) return false;
      if (system && l.system !== system) return false;
      if (hideClosed && l.status === "closed") return false;
      if (openNow && libraryState(l).kind !== "open") return false;
      if (words.length) {
        const hay = `${l.name} ${l.neighborhood} ${l.borough} ${l.address} ${l.system} ${l.type}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [libraries, q, borough, system, hideClosed, openNow, tick]);

  const byDistance = sort === "nearest" && !!loc;
  const listed = useMemo(() => {
    let list = follow && desktop && bounds && !byDistance ? filtered.filter((l) => bounds.contains([l.lat, l.lng])) : filtered;
    if (byDistance && loc) list = [...list].sort((a, b) => km(loc, [a.lat, a.lng]) - km(loc, [b.lat, b.lng]));
    return list;
  }, [filtered, follow, desktop, bounds, byDistance, loc]);

  const fitKey = [q, borough, system, openNow, hideClosed, byDistance ? loc?.join(",") : ""].join("|");
  const inArea = follow && desktop && bounds && !byDistance && listed.length !== filtered.length;
  const where = (b: string) => (b === "Bronx" ? "the Bronx" : b);
  const place = lockedBorough ? where(lockedBorough) : borough ? where(borough) : "NYC";
  const active = !!(q || (!lockedBorough && borough) || system || openNow || hideClosed);
  const closedCount = filtered.filter((l) => l.status === "closed").length;

  function nearest(v: string) {
    if (v !== "nearest") { setSort("az"); return; }
    setLocError("");
    if (!navigator.geolocation) { setLocError("Location isn't available in this browser."); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => { setLoc([p.coords.latitude, p.coords.longitude]); setSort("nearest"); document.getElementById("results")?.scrollIntoView({ behavior: "smooth" }); },
      () => setLocError("Allow location access to sort by distance."),
      { timeout: 10000, maximumAge: 300000 },
    );
  }

  function select(slug: string) {
    setHl(slug);
    document.getElementById(`card-${slug}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function clear() {
    setQ(""); if (!lockedBorough) setBorough(""); setSystem(""); setOpenNow(false); setHideClosed(false);
  }

  const byId = useMemo(() => new Map(libraries.map((l) => [l.slug, l])), [libraries]);
  const kindOf = (x: MapItem) => (byId.get(x.slug)?.status === "closed" ? "lib-closed" : "lib");
  const subtitleOf = (x: MapItem) => {
    const l = byId.get(x.slug);
    return `${l?.system ?? ""} · ${x.neighborhood || x.borough}${l?.status === "closed" ? " · Temporarily closed" : ""}`;
  };

  return (
    <>
      <div className="filters" id="results">
        <div className="filters-inner" role="search">
          <div className="search">
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7" fill="none" stroke="#1b1f3b" strokeWidth="2.5" /><path d="M16 16l5.5 5.5" stroke="#1b1f3b" strokeWidth="2.5" strokeLinecap="round" /></svg>
            <label htmlFor="lq" className="sr-only">Search libraries by name, neighborhood or address</label>
            <input id="lq" type="search" placeholder="Library, neighborhood or address" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" />
          </div>
          {!lockedBorough && (
            <select aria-label="Borough" className={`select${borough ? " active" : ""}`} value={borough} onChange={(e) => setBorough(e.target.value)}>
              <option value="">All boroughs</option>
              {BOROUGHS.map((b) => <option key={b.slug} value={b.name}>{b.name}</option>)}
            </select>
          )}
          {!lockedBorough && (
            <select aria-label="Library system" className={`select${system ? " active" : ""}`} value={system} onChange={(e) => setSystem(e.target.value as LibrarySystem | "")}>
              <option value="">All library systems</option>
              <option value="NYPL">NYPL (Manhattan, Bronx, Staten Island)</option>
              <option value="BPL">Brooklyn Public Library</option>
              <option value="QPL">Queens Public Library</option>
            </select>
          )}
          <button className="chip" aria-pressed={openNow} onClick={() => setOpenNow((v) => !v)}>
            <span className="dot" aria-hidden="true" /> Open now
          </button>
          <button className="chip" aria-pressed={hideClosed} onClick={() => setHideClosed((v) => !v)}>
            Hide closed for renovation
          </button>
          {active && <button className="clear" onClick={clear}>Clear</button>}
        </div>
      </div>

      <div className={`split${showMap ? " show-map" : ""}`}>
        <div className="list-pane">
          <div className="result-head">
            <h2 aria-live="polite">
              <b>{listed.length}</b> {listed.length === 1 ? "library" : "libraries"} {inArea ? "in this map area" : `in ${place}`}
              {!hideClosed && closedCount > 0 && !openNow && <span className="muted-inline"> · {closedCount} temporarily closed</span>}
            </h2>
            <label className="sort">
              Sort
              <select className="select" value={sort} onChange={(e) => nearest(e.target.value)}>
                <option value="az">A–Z</option>
                <option value="nearest">Nearest to me</option>
              </select>
            </label>
          </div>
          {locError && <p className="muted" role="status" style={{ marginTop: -8, marginBottom: 12 }}>{locError}</p>}
          {desktop && !byDistance && (
            <label className="map-follow">
              <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} /> Update the list when I move the map
            </label>
          )}
          {listed.length === 0 ? (
            <div className="empty">
              <p><strong>No libraries match.</strong></p>
              <p>{inArea ? "Zoom out or move the map to see more." : openNow ? "None are open right now. Try again later or turn off Open now." : "Try removing a filter."}</p>
              {active && <button className="btn ghost" onClick={clear}>Clear filters</button>}
            </div>
          ) : (
            <div className="cards lib-cards">
              {listed.map((l, i) => (
                <LibraryCard key={l.slug} l={l} highlighted={hl === l.slug} onHover={setHl} eager={i < 2}
                  miles={byDistance && loc ? km(loc, [l.lat, l.lng]) * 0.621371 : null} />
              ))}
            </div>
          )}
        </div>
        <div className="map-pane">
          <MapView museums={filtered} highlighted={hl} onSelect={select} onBoundsChange={setBounds} fitKey={fitKey} visible={desktop || showMap}
            user={loc} focus={byDistance ? listed.slice(0, 6) : null} label="Map of public libraries"
            hrefBase="/libraries/" kindOf={kindOf} subtitleOf={subtitleOf} legend={LEGEND} />
        </div>
      </div>
      <button className="map-toggle" onClick={() => setShowMap((v) => !v)} aria-pressed={showMap}>
        {showMap ? "List" : "Map"}
      </button>
    </>
  );
}
