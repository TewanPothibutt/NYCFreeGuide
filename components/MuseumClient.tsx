"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { Museum } from "@/lib/types";
import { nycNow, weekRows } from "@/lib/hours";
import { Heart } from "./MuseumCard";
import MuseumCard from "./MuseumCard";
import { useFavorites } from "./useFavorites";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <div className="map" /> });

export function MiniMap({ m }: { m: Museum }) {
  return (
    <div className="mini-map">
      <MapView museums={[m]} zoom={15} showLegend={false} label={`Map showing ${m.name}`} />
    </div>
  );
}

export function SaveHeart({ m }: { m: Museum }) {
  const fav = useFavorites();
  return <Heart saved={fav.has(m.slug)} name={m.name} onClick={() => fav.toggle(m.slug)} />;
}

export function HoursTable({ hours }: { hours: string }) {
  const rows = weekRows(hours);
  const [today, setToday] = useState(-1);
  useEffect(() => setToday(nycNow().day), []);
  if (!rows) return <p style={{ margin: 0 }}>{hours || "Hours not listed. Check the museum's website."}</p>;
  return (
    <table className="hours-table">
      <tbody>
        {rows.map((r) => (
          <tr key={r.day} className={r.idx === today ? "today" : undefined}>
            <td>{r.day}{r.idx === today ? " (today)" : ""}</td>
            <td>{r.hours}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Cards list for Saved / Nearby sections, with working hearts. */
export function CardGrid({ museums }: { museums: Museum[] }) {
  const fav = useFavorites();
  return (
    <div className="cards">
      {museums.map((m) => <MuseumCard key={m.slug} m={m} saved={fav.has(m.slug)} onToggleSave={fav.toggle} />)}
    </div>
  );
}
