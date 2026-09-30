const COLORS: Record<string, string> = {
  "1": "#EE352E", "2": "#EE352E", "3": "#EE352E",
  "4": "#00933C", "5": "#00933C", "6": "#00933C",
  "7": "#B933AD",
  A: "#0039A6", C: "#0039A6", E: "#0039A6",
  B: "#FF6319", D: "#FF6319", F: "#FF6319", M: "#FF6319",
  G: "#6CBE45",
  J: "#996633", Z: "#996633",
  L: "#A7A9AC",
  N: "#FCCC0A", Q: "#FCCC0A", R: "#FCCC0A", W: "#FCCC0A",
  S: "#808183",
};
const DARK_TEXT = new Set(["N", "Q", "R", "W"]);

export default function Subway({ lines, label = true }: { lines: string[]; label?: boolean }) {
  if (!lines.length) return null;
  return (
    <div className="subway" aria-label={label ? `Nearby subway: ${lines.join(", ")}` : undefined}>
      {lines.map((l) => (
        <span
          key={l}
          className="line"
          aria-hidden={label ? true : undefined}
          style={{ background: COLORS[l] ?? "#808183", color: DARK_TEXT.has(l) ? "#1b1f3b" : "#fff" }}
        >
          {l}
        </span>
      ))}
    </div>
  );
}
