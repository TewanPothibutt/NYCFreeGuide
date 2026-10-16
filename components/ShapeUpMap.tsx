"use client";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";
import type { Map as LMap, Marker } from "leaflet";

/** One venue on the map. n > 0 when its classes are on screen in the list (the pin shows that number). */
export type ClassPlace = {
  key: string;
  lat: number;
  lng: number;
  name: string;
  borough: string;
  n: number;
  classes: { title: string; when: string; url: string }[];
};

type Props = { places: ClassPlace[]; selected: string | null; highlighted: string | null; onSelect: (key: string) => void; fitKey: string; visible: boolean };

const NYC_CENTER: [number, number] = [40.7128, -73.95];

export default function ShapeUpMap({ places, selected, highlighted, onSelect, fitKey, visible }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<LMap | null>(null);
  const L = useRef<typeof import("leaflet") | null>(null);
  const markers = useRef<Map<string, Marker>>(new Map());
  const latest = useRef(places);
  latest.current = places;
  const cb = useRef(onSelect);
  cb.current = onSelect;
  const sel = useRef(selected);
  sel.current = selected;
  const drawn = useRef("");

  useEffect(() => {
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    import("leaflet").then((leaflet) => {
      if (cancelled || !el.current || map.current) return;
      L.current = leaflet;
      const m = leaflet.map(el.current, { center: NYC_CENTER, zoom: 11, scrollWheelZoom: false });
      leaflet.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(m);
      m.on("focus", () => m.scrollWheelZoom.enable());
      m.on("blur", () => m.scrollWheelZoom.disable());
      map.current = m;
      draw(true);
      let settled = false;
      ro = new ResizeObserver(() => { m.invalidateSize(); if (!settled) { settled = true; draw(true); } else if (sel.current) focusOn(sel.current); });
      ro.observe(el.current);
    });
    return () => { cancelled = true; ro?.disconnect(); map.current?.remove(); map.current = null; markers.current.clear(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function draw(fit: boolean) {
    const leaflet = L.current, m = map.current;
    if (!leaflet || !m) return;
    for (const mk of markers.current.values()) mk.remove();
    markers.current.clear();
    const list = latest.current;
    drawn.current = JSON.stringify(list);
    // Unnumbered pins first so numbered ones sit on top.
    for (const p of [...list].sort((a, b) => (a.n ? 1 : 0) - (b.n ? 1 : 0))) {
      const html = p.n ? `<div class="su-pin" data-key="${p.key}">${p.n}</div>` : `<div class="su-pin dot" data-key="${p.key}"></div>`;
      const size = p.n ? 28 : 12;
      const icon = leaflet.divIcon({ className: "", html, iconSize: [size, size], iconAnchor: [size / 2, size / 2], popupAnchor: [0, -size / 2] });
      const mk = leaflet.marker([p.lat, p.lng], { icon, title: p.name, keyboard: true, zIndexOffset: p.n ? 500 : 0 }).addTo(m);
      const box = document.createElement("div");
      box.className = "popup";
      const b = document.createElement("b");
      b.textContent = p.name;
      box.append(b, document.createTextNode(p.borough));
      const ul = document.createElement("ul");
      ul.className = "su-pop";
      for (const c of p.classes) {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = c.url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.textContent = c.title;
        li.append(a, document.createElement("br"), document.createTextNode(c.when));
        ul.append(li);
      }
      box.append(ul);
      mk.bindPopup(box, { maxWidth: 260 });
      mk.on("click", () => cb.current(p.key));
      markers.current.set(p.key, mk);
    }
    if (sel.current && markers.current.has(sel.current)) { focusOn(sel.current); return; }
    if (fit && list.length) {
      const focus = list.filter((p) => p.n).length ? list.filter((p) => p.n) : list;
      if (focus.length === 1) m.setView([focus[0].lat, focus[0].lng], 14);
      else m.fitBounds(leaflet.latLngBounds(focus.map((p) => [p.lat, p.lng])), { padding: [36, 36], maxZoom: 14 });
    }
  }

  useEffect(() => { draw(true); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [fitKey]);
  // Only rebuild pins when what they show changed (rebuilding closes the open popup).
  useEffect(() => { if (JSON.stringify(places) !== drawn.current) draw(false); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [places]);

  useEffect(() => {
    if (!visible || !map.current) return;
    const m = map.current;
    const t = setTimeout(() => { m.invalidateSize({ pan: false }); if (sel.current) focusOn(sel.current); else draw(true); }, 120);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  function focusOn(key: string) {
    const m = map.current, mk = markers.current.get(key);
    if (!m || !mk) return;
    m.invalidateSize({ pan: false });
    m.setView(mk.getLatLng(), Math.max(m.getZoom(), 14));
    mk.openPopup();
  }

  useEffect(() => {
    if (selected) focusOn(selected);
    else { map.current?.closePopup(); draw(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  useEffect(() => {
    for (const [key, mk] of markers.current) mk.getElement()?.querySelector(".su-pin")?.classList.toggle("hl", key === highlighted || key === selected);
  }, [highlighted, selected, places]);

  return <div ref={el} className="map" role="region" aria-label="Map of Shape Up NYC class locations" />;
}
