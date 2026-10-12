"use client";
import Link from "next/link";
import type { Library, Museum } from "@/lib/types";
import { libFavKey } from "@/lib/library-status";
import LibraryCard from "./LibraryCard";
import MuseumCard from "./MuseumCard";
import { useFavorites } from "./useFavorites";

export default function SavedList({ museums, libraries }: { museums: Museum[]; libraries: Library[] }) {
  const fav = useFavorites();
  const saved = museums.filter((m) => fav.ids.includes(m.slug));
  const savedLibs = libraries.filter((l) => fav.ids.includes(libFavKey(l.slug)));
  if (!saved.length && !savedLibs.length)
    return (
      <div className="empty">
        <p><strong>Nothing saved yet.</strong></p>
        <p>Browse <Link href="/">free museums</Link> or <Link href="/libraries/">libraries</Link> and tap the heart to build your list.</p>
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
    </>
  );
}
