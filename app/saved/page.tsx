import type { Metadata } from "next";
import { getMuseums } from "@/lib/museums";
import { getLibraries } from "@/lib/libraries";
import { getShapeUp } from "@/lib/shapeup";
import SavedList from "@/components/SavedList";
import { SupportCard } from "@/components/Support";

export const metadata: Metadata = { title: "Saved", robots: { index: false } };

export default async function SavedPage() {
  const museums = await getMuseums();
  const libraries = await getLibraries();
  const classes = (await getShapeUp()).classes.map(({ id, title, url, start, park, borough }) => ({ id, title, url, start, park, borough }));
  return (
    <div className="page">
      <h1 style={{ fontSize: 34, letterSpacing: "-0.02em", margin: "8px 0" }}>Saved</h1>
      <p className="muted" style={{ marginBottom: 20 }}>Tap the heart on any museum, library or class to save it. Your list stays on this device only; no account needed.</p>
      <SavedList museums={museums} libraries={libraries} classes={classes} />
      <SupportCard />
    </div>
  );
}
