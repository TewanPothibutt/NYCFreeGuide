"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { Museum } from "@/lib/types";
import { nycNow, parseHours } from "@/lib/hours";
import { photoFor } from "./museum-helpers";

type Item = { m: Museum; openNow: boolean; label: string; sortKey: number };

const fmt = (min: number) => {
  const h = Math.floor(min / 60) % 24, mm = min % 60;
  return `${h % 12 === 0 ? 12 : h % 12}${mm ? ":" + String(mm).padStart(2, "0") : ""}${h < 12 ? "am" : "pm"}`;
};

/** Museums still open today (open now first), or tomorrow's if today is basically over. Computed in NYC time in the browser. */
function pick(museums: Museum[]) {
  const { day, minutes } = nycNow();
  const build = (d: number, from: number): Item[] =>
    museums.flatMap((m) => {
      const week = parseHours(m.hours);
      if (!week) return [];
      const r = week[d].find(([, b]) => b - 30 > from);
      if (!r) return [];
      const [a, b] = r;
      const openNow = from > 0 && from >= a && from < b;
      return [{ m, openNow, label: openNow ? `Open now · until ${fmt(b)}` : `${fmt(a)}–${fmt(b)}`, sortKey: openNow ? b - 2000 : a }];
    });
  let items = build(day, minutes);
  let when: "today" | "tomorrow" = "today";
  if (items.length < 4) { items = build((day + 1) % 7, 0); when = "tomorrow"; }
  // Open now first; within each group, museums with real photos first (the strip is visual), then by time.
  items.sort((x, y) =>
    x.openNow !== y.openNow ? (x.openNow ? -1 : 1)
    : !!x.m.photoUrl !== !!y.m.photoUrl ? (x.m.photoUrl ? -1 : 1)
    : x.sortKey - y.sortKey || x.m.name.localeCompare(y.m.name));
  return { items, when, total: items.length };
}

export default function TodayStrip({ museums }: { museums: Museum[] }) {
  const [state, setState] = useState<ReturnType<typeof pick> | null>(null);
  useEffect(() => {
    const run = () => setState(pick(museums));
    run();
    const t = setInterval(run, 5 * 60_000);
    return () => clearInterval(t);
  }, [museums]);

  const seeAll = () => window.dispatchEvent(new CustomEvent("nycfg:search", { detail: state?.when === "tomorrow" ? "open tomorrow" : "open today" }));
  const dateLabel = new Date(Date.now() + (state?.when === "tomorrow" ? 86400000 : 0)).toLocaleDateString("en-US", { timeZone: "America/New_York", weekday: "long", month: "short", day: "numeric" });

  return (
    <section className="today" aria-labelledby="today-title">
      <div className="today-head">
        <h2 id="today-title">
          {state?.when === "tomorrow" ? "Free tomorrow" : "Free today"}
          <span>{state ? ` · ${dateLabel}` : ""}</span>
        </h2>
        {state && state.total > 0 && (
          <button className="today-all" onClick={seeAll}>See all {state.total} →</button>
        )}
      </div>
      <div className="today-row">
        {!state
          ? Array.from({ length: 6 }, (_, i) => <div key={i} className="today-card skeleton" aria-hidden="true" />)
          : state.items.slice(0, 10).map(({ m, openNow, label }) => (
              <Link key={m.slug} href={`/museums/${m.slug}/`} className="today-card">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photoFor(m)} alt="" loading="lazy" width={240} height={150} />
                <span className="today-name">{m.name}</span>
                <span className="today-meta">{m.neighborhood || m.borough}</span>
                <span className={`today-hours${openNow ? " now" : ""}`}>{label}</span>
              </Link>
            ))}
      </div>
    </section>
  );
}
