"use client";
import Link from "next/link";
import type { Museum } from "@/lib/types";
import OpenTag from "./OpenTag";
import Pills from "./Pills";
import ShareButton from "./ShareButton";
import Subway from "./Subway";
import { admissionLine, badgeClass, directionsUrl, photoFor, place } from "./museum-helpers";

type Props = {
  m: Museum;
  saved: boolean;
  onToggleSave: (slug: string) => void;
  highlighted?: boolean;
  onHover?: (slug: string | null) => void;
  eager?: boolean;
  /** Hours on the searched day, e.g. "Fri 10am–9pm" (plain-language search). */
  when?: string | null;
  /** Distance from the visitor, when sorting by nearest. */
  miles?: number | null;
};

export function Heart({ saved, onClick, name }: { saved: boolean; onClick: () => void; name: string }) {
  return (
    <button className="heart" aria-pressed={saved} aria-label={saved ? `Remove ${name} from saved` : `Save ${name}`} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.8 4.5c2.1 0 3.6 1.2 5.2 3 1.6-1.8 3.1-3 5.2-3 3.8 0 5.9 3.9 4.4 7.3C19.5 16.4 12 21 12 21z" fill="none" stroke="#1b1f3b" strokeWidth="2" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export default function MuseumCard({ m, saved, onToggleSave, highlighted, onHover, eager, when, miles }: Props) {
  const href = `/museums/${m.slug}/`;
  return (
    <article
      id={`card-${m.slug}`}
      className={`card${highlighted ? " hl" : ""}${m.featured ? " featured" : ""}`}
      onMouseEnter={() => onHover?.(m.slug)}
      onMouseLeave={() => onHover?.(null)}
      onFocus={() => onHover?.(m.slug)}
    >
      <div className="card-photo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photoFor(m)}
          alt={m.photoUrl ? `${m.name}, ${m.neighborhood || m.borough}` : ""}
          loading={eager ? "eager" : "lazy"}
          width={600}
          height={450}
        />
        {m.featured && <span className="tag-featured">Featured · Paid</span>}
        <Heart saved={saved} name={m.name} onClick={() => onToggleSave(m.slug)} />
        {m.photoCredit && <span className="credit">Photo: {m.photoCredit}</span>}
      </div>
      <div className="card-body">
        <div className="card-title">
          <h3>
            <Link href={href}>{m.name}</Link>
          </h3>
          <span className={`badge ${badgeClass(m)}`}>{m.admissionType}</span>
        </div>
        <p className="muted">{place(m)}{miles != null && <span className="dist"> · {miles < 0.1 ? "< 0.1" : miles.toFixed(1)} mi</span>}</p>
        <div className="tags">
          <span className="tag">{m.category}</span>
          {when ? <span className="tag open">{when}</span> : <OpenTag hours={m.hours} />}
        </div>
        <Pills pills={m.pills} />
        <div className="note">{admissionLine(m)}</div>
        <p className="addr">{m.address}</p>
        <p className="desc">{m.description}</p>
        <Subway lines={m.subwayLines} />
        <div className="card-links">
          <a href={directionsUrl(m)} target="_blank" rel="noopener noreferrer">
            Directions
          </a>
          <a href={m.website} target="_blank" rel="noopener noreferrer">
            Official site
          </a>
          <ShareButton path={href} title={m.name} text={`${m.name}: ${m.admissionType.toLowerCase()} in ${m.neighborhood || m.borough}`} kind="museum" id={m.slug} />
        </div>
      </div>
    </article>
  );
}
