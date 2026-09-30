import type { Metadata } from "next";
import { getMuseums } from "@/lib/museums";
import SavedList from "@/components/SavedList";

export const metadata: Metadata = { title: "Saved museums", robots: { index: false } };

export default async function SavedPage() {
  const museums = await getMuseums();
  return (
    <div className="page">
      <h1 style={{ fontSize: 34, letterSpacing: "-0.02em", margin: "8px 0" }}>Saved museums</h1>
      <p className="muted" style={{ marginBottom: 20 }}>Tap the heart on any museum to save it. Your list stays on this device only; no account needed.</p>
      <SavedList museums={museums} />
    </div>
  );
}
