import { ImageResponse } from "next/og";

/** Link-preview card (1200×630) for one listing: what shows when a page is texted or posted. */
export const OG_SIZE = { width: 1200, height: 630 };

type Card = {
  kicker: string;
  title: string;
  badge: string;
  badgeTone: "free" | "pwyw" | "lib" | "closed";
  place: string;
  chips: string[];
};

const TONES = {
  free: { bg: "#e9f7ee", ink: "#0b6b34", dot: "#16a34a" },
  pwyw: { bg: "#fff1e8", ink: "#a8430c", dot: "#ff6319" },
  lib: { bg: "#e8eefb", ink: "#0039a6", dot: "#0039a6" },
  closed: { bg: "#fff6dd", ink: "#8a5a00", dot: "#a7a9ac" },
};

export function ogCard({ kicker, title, badge, badgeTone, place, chips }: Card) {
  const tone = TONES[badgeTone];
  const size = title.length > 46 ? 64 : title.length > 28 ? 76 : 88;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#ffffff", padding: "64px 72px", fontFamily: "sans-serif", color: "#0f1117", borderTop: "14px solid #fccc0a" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div style={{ width: 22, height: 22, borderRadius: 11, background: "#fccc0a", display: "flex" }} />
          <div style={{ fontSize: 30, fontWeight: 700, display: "flex" }}>
            NYCFreeGuide<span style={{ color: "#8a8f9c", marginLeft: 14, fontWeight: 400 }}>· {kicker}</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 26 }}>
          <div style={{ display: "flex" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, background: tone.bg, color: tone.ink, fontSize: 30, fontWeight: 700, padding: "10px 24px", borderRadius: 999 }}>
              <div style={{ width: 14, height: 14, borderRadius: 7, background: tone.dot, display: "flex" }} />
              {badge}
            </div>
          </div>
          <div style={{ fontSize: size, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, display: "flex" }}>{title}</div>
          <div style={{ fontSize: 34, color: "#4b5160", display: "flex" }}>{place}</div>
        </div>
        <div style={{ display: "flex", gap: 14, minHeight: 50 }}>
          {chips.slice(0, 3).map((c) => (
            <div key={c} style={{ display: "flex", fontSize: 26, fontWeight: 600, border: "2px solid #dcdde3", borderRadius: 999, padding: "8px 20px", color: "#0f1117" }}>{c}</div>
          ))}
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
