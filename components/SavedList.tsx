"use client";
import Link from "next/link";
import type { Library, Museum } from "@/lib/types";
import { libFavKey } from "@/lib/library-status";
import { classFavKey } from "@/lib/shapeup-types";
import LibraryCard from "./LibraryCard";
import MuseumCard from "./MuseumCard";
import { useFavorites } from "./useFavorites";

type SavedClass = { id: string; title: string; url: string; start: string; park: string; borough: string };

export default function SavedList({ museums, libraries, classes = [] }: { museums: Museum[]; libraries: Library[]; classes?: SavedClass[] }) {
  const fav = useFavorites();
  const saved = museums.filter((m) => fav.ids.includes(m.slug));
  const savedLibs = libraries.filter((l) => fav.ids.includes(libFavKey(l.slug)));
  const savedClasses = classes.filter((c) => fav.ids.includes(classFavKey(c.id)));
  if (!saved.length && !savedLibs.length && !savedClasses.length)
    return (
      <div className="empty">
        <p><strong>Nothing saved yet.</strong></p>
        <p>Browse <Link href="/">free museums</Link>, <Link href="/libraries/">libraries</Link> or <Link href="/shape-up-nyc/">fitness classes</Link> and tap the heart to build your list.</p>
      </div>
    );
  return (
    <>
      {saved.length > 0 && (
        <div className="cards">
          {saved.map((m) => <MuseumCard key={m.slug} m={m} saved onToggleSave={fav.toggle} />)}
        </div>
      )}
      {savedLibs.length > 0 && (
        <>
          <h2 className="section-title" style={{ marginTop: saved.length ? 48 : 8 }}>Libraries</h2>
          <div className="cards lib-cards">{savedLibs.map((l) => <LibraryCard key={l.slug} l={l} />)}</div>
        </>
      )}
      {savedClasses.length > 0 && (
        <>
          <h2 className="section-title" style={{ marginTop: saved.length || savedLibs.length ? 48 : 8 }}>Fitness classes</h2>
          <ul className="saved-classes">
            {savedClasses.map((c) => {
              const d = new Date(c.start);
              return (
                <li key={c.id}>
                  <a href={c.url} target="_blank" rel="noopener noreferrer"><b>{c.title}</b></a>
                  <span className="muted">
                    {d.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} ET · {c.park} · {c.borough}
                  </span>
                  <button className="u-clear" onClick={() => fav.toggle(classFavKey(c.id))}>Remove</button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
