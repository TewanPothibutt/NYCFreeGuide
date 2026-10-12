"use client";
import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import type { Library } from "@/lib/types";
import { nycNow, weekRows } from "@/lib/hours";
import { isTempClosed, nycDate } from "@/lib/library-status";
import { useLibraryState, stateClass } from "./LibraryStatus";
import LibraryCard from "./LibraryCard";

const MapView = dynamic(() => import("./MapView"), { ssr: false, loading: () => <div className="map" /> });
const SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function LibraryMiniMap({ l }: { l: Library }) {
  return (
    <div className="mini-map">
      <MapView museums={[l]} zoom={15} showLegend={false} label={`Map showing ${l.name}`} hrefBase="/libraries/"
        kindOf={() => (l.status === "closed" ? "lib-closed" : "lib")} subtitleOf={() => `${l.system} · ${l.neighborhood || l.borough}`} />
    </div>
  );
}

/** Big status line at the top of a library page. */
export function LibraryStatusBanner({ l }: { l: Library }) {
  const s = useLibraryState(l);
  if (!s) return <div className="lib-status skeleton" aria-hidden="true" />;
  return (
    <div className={`lib-status ${stateClass(s)}`} role="status">
      <strong>{s.label}</strong>
      {s.kind === "temp" && l.statusNote && <span>{l.statusNote}</span>}
      {s.kind === "temp" && l.closedUntil && <span>Expected to reopen {fmtDate(l.closedUntil)}.</span>}
      {s.kind === "closedDay" && <span>{s.note.replace(/\.$/, "")}.</span>}
      {s.kind === "unknown" && <span>The library hasn&apos;t posted regular hours for today this week. Check the branch page before you go.</span>}
      {s.kind !== "temp" && l.status === "open" && l.statusNote && <span>{l.statusNote}</span>}
    </div>
  );
}

const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });

export function LibraryHours({ l }: { l: Library }) {
  const [today, setToday] = useState(-1);
  const [todayIso, setTodayIso] = useState("");
  useEffect(() => { setToday(nycNow().day); setTodayIso(nycDate()); }, []);
  if (isTempClosed(l)) return <p style={{ margin: 0 }}>No public hours while the library is temporarily closed.</p>;
  const rows = weekRows(l.hours);
  if (!rows) return <p style={{ margin: 0 }}>{l.hours || "Hours not listed. Check the branch page."}</p>;
  const in30 = todayIso ? nycDate(new Date(), 30) : "";
  const upcoming = todayIso ? [...l.closures, ...l.notices].filter((c) => c.end >= todayIso && c.start <= in30).sort((a, b) => a.start.localeCompare(b.start)) : [];
  return (
    <>
      <table className="hours-table">
        <tbody>
          {rows.map((r) => (
            <tr key={r.day} className={r.idx === today ? "today" : undefined}>
              <td>{r.day}{r.idx === today ? " (today)" : ""}</td>
              <td>{l.unconfirmedDays.includes(SHORT[r.idx]) ? <span className="muted-inline">Check branch page</span> : r.hours}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {upcoming.length > 0 && (
        <div className="upcoming">
          <p className="muted" style={{ margin: "14px 0 6px" }}>Coming up</p>
          <ul>
            {upcoming.map((c) => (
              <li key={c.start + c.note}><b>{c.start === c.end ? fmtDate(c.start) : `${fmtDate(c.start)} – ${fmtDate(c.end)}`}</b> {c.note}</li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

export function LibraryGrid({ libraries }: { libraries: Library[] }) {
  return <div className="cards lib-cards">{libraries.map((l) => <LibraryCard key={l.slug} l={l} />)}</div>;
}

/** Hero button: sort the list below by distance. */
export function NearestLibraryButton() {
  return (
    <button className="borough-btn near" onClick={() => window.dispatchEvent(new Event("nycfg:libs-near"))}>
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l7 19-7-4-7 4 7-19z" fill="currentColor" /></svg>
      Nearest to me
    </button>
  );
}
