"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as LMap, Marker, LatLngBounds } from "leaflet";
import type { Museum } from "@/lib/types";

/** Anything with a place on the map. Museums use the defaults; libraries pass their own pin kind, subtitle and link. */
export type MapItem = Pick<Museum, "slug" | "name" | "lat" | "lng" | "borough" | "neighborhood"> & { admissionType?: string };
type Opts = {
  hrefBase?: string;
  kindOf?: (x: MapItem) => string;
  subtitleOf?: (x: MapItem) => string;
  legend?: { label: string; color: string }[];
};

type Props = Opts & {
  museums: MapItem[];
  highlighted?: string | null;
  onSelect?: (slug: string) => void;
  onBoundsChange?: (b: LatLngBounds) => void;
  /** Zoom for a single museum (museum page). Omit to fit all pins. */
  zoom?: number;
  showLegend?: boolean;
  label?: string;
  /** When this changes, refit the map to the current pins. */
  fitKey?: string;
  /** Leaflet needs a resize nudge when its container goes from hidden to shown (mobile toggle). */
  visible?: boolean;
  /** Visitor's location: shows a "you are here" dot. */
  user?: [number, number] | null;
  /** When set, fits the map to these museums (plus the visitor) instead of all pins. */
  focus?: MapItem[] | null;
};

const NYC_CENTER: [number, number] = [40.7128, -73.95];

const museumKind = (x: MapItem) => (x.admissionType === "Always Free" ? "free" : "pwyw");
const museumSubtitle = (x: MapItem) => `${x.admissionType} · ${x.neighborhood || x.borough}`;
const MUSEUM_LEGEND = [{ label: "Always Free", color: "var(--free)" }, { label: "Pay What You Wish", color: "var(--pwyw)" }];

export default function MapView({ museums, highlighted, onSelect, onBoundsChange, zoom, showLegend = true, label = "Map of museums", fitKey, visible = true, user, focus,
  hrefBase = "/museums/", kindOf = museumKind, subtitleOf = museumSubtitle, legend = MUSEUM_LEGEND }: Props) {
  const opts = useRef({ hrefBase, kindOf, subtitleOf });
  opts.current = { hrefBase, kindOf, subtitleOf };
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const markers = useRef<Map<string, Marker>>(new Map());
  const L = useRef<typeof import("leaflet") | null>(null);
  const cb = useRef({ onSelect, onBoundsChange });
  cb.current = { onSelect, onBoundsChange };
  const latest = useRef(museums);
  latest.current = museums;
  const focusRef = useRef({ focus, user });
  focusRef.current = { focus, user };
  const userMarker = useRef<import("leaflet").CircleMarker | null>(null);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    import("leaflet").then((leaflet) => {
      if (cancelled || !el.current || map.current) return;
      L.current = leaflet;
      const m = leaflet.map(el.current, { center: NYC_CENTER, zoom: zoom ?? 11, scrollWheelZoom: true, zoomControl: true });
      leaflet
        .tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        })
        .addTo(m);
      m.on("moveend", () => cb.current.onBoundsChange?.(m.getBounds()));
      map.current = m;
      drawMarkers(museums, true);
      // Leaflet measures its box once; re-measure (and refit on first settle) when layout changes.
      let settled = false;
      ro = new ResizeObserver(() => {
        m.invalidateSize();
        if (!settled) { settled = true; drawMarkers(latest.current, true); }
      });
      ro.observe(el.current);
    });
    return () => {
      cancelled = true;
      ro?.disconnect();
      map.current?.remove();
      map.current = null;
      markers.current.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function drawMarkers(list: MapItem[], fit: boolean) {
    const leaflet = L.current, m = map.current;
    if (!leaflet || !m) return;
    const keep = new Set(list.map((x) => x.slug));
    for (const [slug, mk] of markers.current) if (!keep.has(slug)) { mk.remove(); markers.current.delete(slug); }
    for (const x of list) {
      if (markers.current.has(x.slug)) continue;
      const kind = opts.current.kindOf(x);
      const icon = leaflet.divIcon({ className: "", html: `<div class="pin ${kind}" data-slug="${x.slug}"></div>`, iconSize: [22, 22], iconAnchor: [11, 11], popupAnchor: [0, -12] });
      const mk = leaflet.marker([x.lat, x.lng], { icon, title: x.name, alt: `${x.name}, ${opts.current.subtitleOf(x)}`, keyboard: true }).addTo(m);
      const popup = document.createElement("div");
      popup.className = "popup";
      const b = document.createElement("b");
      b.textContent = x.name;
      const a = document.createElement("a");
      a.href = `${opts.current.hrefBase}${x.slug}/`;
      a.textContent = "View details →";
      popup.append(b, document.createTextNode(opts.current.subtitleOf(x)), document.createElement("br"), a);
      mk.bindPopup(popup);
      mk.on("click", () => cb.current.onSelect?.(x.slug));
      markers.current.set(x.slug, mk);
    }
    const f = focusRef.current;
    if (fit && f.focus?.length) {
      const pts: [number, number][] = f.focus.map((x) => [x.lat, x.lng]);
      if (f.user) pts.push(f.user);
      m.fitBounds(leaflet.latLngBounds(pts), { padding: [40, 40], maxZoom: 15 });
    } else if (fit && list.length) {
      if (list.length === 1) m.setView([list[0].lat, list[0].lng], zoom ?? 15);
      else m.fitBounds(leaflet.latLngBounds(list.map((x) => [x.lat, x.lng])), { padding: [30, 30] });
    }
  }

  // Keep markers in sync with the filtered list (without refitting, so the map doesn't jump while you pan).
  useEffect(() => {
    drawMarkers(museums, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [museums]);

  useEffect(() => {
    if (fitKey !== undefined) drawMarkers(museums, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey]);

  useEffect(() => {
    if (!visible || !map.current) return;
    const m = map.current;
    const t = setTimeout(() => { m.invalidateSize(); drawMarkers(museums, true); }, 50);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // "You are here" dot.
  useEffect(() => {
    const leaflet = L.current, m = map.current;
    if (!leaflet || !m) return;
    userMarker.current?.remove();
    userMarker.current = user
      ? leaflet.circleMarker(user, { radius: 8, color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }).bindTooltip("You are here").addTo(m)
      : null;
  }, [user]);

  // Highlight the pin for the hovered / selected card.
  useEffect(() => {
    for (const [slug, mk] of markers.current) {
      const pin = mk.getElement()?.querySelector(".pin");
      pin?.classList.toggle("hl", slug === highlighted);
      if (slug === highlighted) mk.setZIndexOffset(1000);
      else mk.setZIndexOffset(0);
    }
  }, [highlighted, museums]);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <div ref={el} className="map" role="region" aria-label={label} />
      {showLegend && (
        <div className="map-legend" aria-hidden="true">
          {legend.map((l) => <span key={l.label}><i style={{ background: l.color }} />{l.label}</span>)}
        </div>
      )}
    </div>
  );
}
