"use client";
import { useEffect, useState } from "react";
import { isOpenNow } from "@/lib/hours";

/** Computed in the browser (NYC time) so static pages never show a stale status. Hidden when hours are unknown. */
export default function OpenTag({ hours }: { hours: string }) {
  const [open, setOpen] = useState<boolean | null>(null);
  useEffect(() => {
    const tick = () => setOpen(isOpenNow(hours));
    tick();
    const t = setInterval(tick, 60_000);
    return () => clearInterval(t);
  }, [hours]);
  if (open === null) return null;
  return <span className={`tag ${open ? "open" : "closed"}`}>{open ? "Open now" : "Closed now"}</span>;
}
