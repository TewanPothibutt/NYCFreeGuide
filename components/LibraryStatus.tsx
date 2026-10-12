"use client";
import { useEffect, useState } from "react";
import { libraryState, type LibState } from "@/lib/library-status";
import type { Library } from "@/lib/types";

/** Live status tag, computed in the browser in NYC time. */
export function useLibraryState(l: Library) {
  const [s, setS] = useState<LibState | null>(null);
  useEffect(() => {
    const tick = () => setS(libraryState(l));
    tick();
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, [l]);
  return s;
}

export const stateClass = (s: LibState) => (s.kind === "open" ? "open" : s.kind === "temp" ? "temp" : s.kind === "unknown" ? "" : "closed");

export default function LibraryStatus({ l }: { l: Library }) {
  const s = useLibraryState(l);
  if (!s) return null;
  return <span className={`tag ${stateClass(s)}`}>{s.label}</span>;
}
