"use client";
import Link from "next/link";
import type { Library } from "@/lib/types";
import { libDirections, libPlace } from "@/lib/library-status";
import Subway from "./Subway";
import LibraryStatus from "./LibraryStatus";


type Props = { l: Library; highlighted?: boolean; onHover?: (slug: string | null) => void; miles?: number | null };

export default function LibraryCard({ l, highlighted, onHover, miles }: Props) {
  const closed = l.status === "closed";
  return (
    <article
      id={`card-${l.slug}`}
      className={`card lib-card${highlighted ? " hl" : ""}${closed ? " is-closed" : ""}`}
      onMouseEnter={() => onHover?.(l.slug)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(l.slug)}
    >
      <div className="card-body">
        <div className="card-title">
          <h3><Link href={`/libraries/${l.slug}/`}>{l.name}</Link></h3>
          <span className={`sys sys-${l.system.toLowerCase()}`} title={l.system}>{l.system}</span>
        </div>
        <p className="muted">{libPlace(l)}{miles != null && <span className="dist"> · {miles < 0.1 ? "< 0.1" : miles.toFixed(1)} mi</span>}</p>
        <div className="tags">
          <LibraryStatus l={l} />
          {l.type !== "Branch library" && <span className="tag">{l.type}</span>}
        </div>
        {closed && l.statusNote && <div className="note">{l.statusNote}</div>}
        <p className="addr">{l.address}</p>
        <Subway lines={l.subwayLines} />
        <div className="card-links">
          <a href={libDirections(l)} target="_blank" rel="noopener noreferrer">Directions</a>
          <a href={l.website} target="_blank" rel="noopener noreferrer">Branch page</a>
        </div>
      </div>
    </article>
  );
}
