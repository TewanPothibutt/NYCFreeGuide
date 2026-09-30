"use client";
import Link from "next/link";
import type { Museum } from "@/lib/types";
import MuseumCard from "./MuseumCard";
import { useFavorites } from "./useFavorites";

export default function SavedList({ museums }: { museums: Museum[] }) {
  const fav = useFavorites();
  const saved = museums.filter((m) => fav.ids.includes(m.slug));
  if (!saved.length)
    return (
      <div className="empty">
        <p><strong>Nothing saved yet.</strong></p>
        <p><Link href="/">Browse free museums</Link> and tap the heart to build your list.</p>
      </div>
    );
  return (
    <div className="cards">
      {saved.map((m) => <MuseumCard key={m.slug} m={m} saved onToggleSave={fav.toggle} />)}
    </div>
  );
}
