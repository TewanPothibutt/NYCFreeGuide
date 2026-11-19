"use client";
import Link from "next/link";
import type { Library } from "@/lib/types";
import { libAccessNote, libBlurb, libDirections, libFavKey, libPlace } from "@/lib/library-status";
import { Heart } from "./MuseumCard";
import LibraryStatus from "./LibraryStatus";
import Pills from "./Pills";
import ShareButton from "./ShareButton";
import { useFavorites } from "./useFavorites";

type Props = { l: Library; highlighted?: boolean; onHover?: (slug: string | null) => void; miles?: number | null; eager?: boolean };

export default function LibraryCard({ l, highlighted, onHover, miles, eager }: Props) {
  const fav = useFavorites();
  const key = libFavKey(l.slug);
  const closed = l.status === "closed";
  const href = `/libraries/${l.slug}/`;
  return (
    <article
      id={`card-${l.slug}`}
      className={`card lib-card${highlighted ? " hl" : ""}${closed ? " is-closed" : ""}`}
      onMouseEnter={() => onHover?.(l.slug)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(l.slug)}
    >
      <div className="card-photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/placeholder-library.svg" alt="" loading={eager ? "eager" : "lazy"} width={600} height={450} />
        <span className={`sys sys-${l.system.toLowerCase()} on-photo`} title={l.system}>{l.system}</span>
        <Heart saved={fav.has(key)} name={l.name} onClick={() => fav.toggle(key)} />
      </div>
      <div className="card-body">
        <div className="card-title">
          <h3><Link href={href}>{l.name}</Link></h3>
          {closed ? <span className="badge temp">Closed for now</span> : <span className="badge free">Free entry</span>}
        </div>
        <p className="muted">{libPlace(l)}{miles != null && <span className="dist"> · {miles < 0.1 ? "< 0.1" : miles.toFixed(1)} mi</span>}</p>
        <div className="tags">
          <span className="tag">{l.type === "Branch library" ? "Library" : l.type}</span>
          <LibraryStatus l={l} />
        </div>
        {!closed && <Pills pills={["No Ticket Needed"]} />}
        <div className="note"><span className="clamp3">{libAccessNote(l)}</span></div>
        <p className="addr">{l.address}</p>
        <p className="desc clamp">{libBlurb(l)}</p>
        {l.amenities.length > 0 && (
          <div className="amenities">
            {l.amenities.slice(0, 2).map((a) => <span key={a} className="amenity">{a}</span>)}
          </div>
        )}
        <div className="card-links">
          <a href={libDirections(l)} target="_blank" rel="noopener noreferrer">Directions</a>
          <a href={l.website} target="_blank" rel="noopener noreferrer">Official site</a>
          <ShareButton path={href} title={l.name} text={`${l.name} (${l.system}), ${libPlace(l)}`} kind="library" id={l.slug} />
          <Link href={href} className="details">Details →</Link>
        </div>
      </div>
    </article>
  );
}
