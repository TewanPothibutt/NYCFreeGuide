import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMuseums } from "@/lib/museums";
import { openingHoursSpec } from "@/lib/hours";
import { SITE_URL, boroughSlug } from "@/lib/site";
import type { Museum } from "@/lib/types";
import OpenTag from "@/components/OpenTag";
import Subway from "@/components/Subway";
import Pills from "@/components/Pills";
import ShareButton from "@/components/ShareButton";
import { CardGrid, HoursTable, MiniMap, SaveHeart } from "@/components/MuseumClient";
import { admissionLine, badgeClass, directionsUrl, photoFor, place } from "@/components/museum-helpers";
import { SupportCard } from "@/components/Support";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getMuseums()).map((m) => ({ slug: m.slug }));
}

async function find(slug: string) {
  return (await getMuseums()).find((m) => m.slug === slug);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const m = await find((await params).slug);
  if (!m) return {};
  const title = `${m.name} – ${m.admissionType}`;
  const who = m.whoQualifies === "Everyone" ? "" : ` for ${m.whoQualifies}`;
  const description = `${m.name} in ${m.neighborhood ? `${m.neighborhood}, ` : ""}${m.borough} is ${m.admissionType.toLowerCase()}${who}. Hours, address, subway lines and what to know before you go.`;
  const url = `/museums/${m.slug}/`;
  return {
    title,
    description,
    alternates: { canonical: url },
    // Preview image made at build time by app/og/museums/[file]/route.tsx.
    openGraph: { title: `${title} | NYCFreeGuide`, description, url, images: [{ url: `/og/museums/${m.slug}.png`, width: 1200, height: 630, alt: `${m.name}: ${m.admissionType}` }] },
    twitter: { card: "summary_large_image", images: [`/og/museums/${m.slug}.png`] },
  };
}

const fmtDate = (d: string) => {
  const dt = new Date(`${d}T12:00:00`);
  return Number.isNaN(dt.getTime()) ? d : dt.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
};

function nearby(all: Museum[], m: Museum, n = 3) {
  const d = (x: Museum) => (x.lat - m.lat) ** 2 + ((x.lng - m.lng) * 0.76) ** 2;
  return all.filter((x) => x.slug !== m.slug).sort((a, b) => d(a) - d(b)).slice(0, n);
}

export default async function MuseumPage({ params }: Params) {
  const all = await getMuseums();
  const { slug } = await params;
  const m = all.find((x) => x.slug === slug);
  if (!m) notFound();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Museum",
    name: m.name,
    url: `${SITE_URL}/museums/${m.slug}/`,
    sameAs: m.website,
    description: m.description,
    image: m.photoUrl || undefined,
    isAccessibleForFree: m.admissionType === "Always Free" && m.whoQualifies === "Everyone",
    publicAccess: true,
    address: { "@type": "PostalAddress", streetAddress: m.address.split(",")[0], addressLocality: m.borough === "Manhattan" ? "New York" : m.borough, addressRegion: "NY", postalCode: m.address.match(/\b1\d{4}\b/)?.[0], addressCountry: "US" },
    geo: { "@type": "GeoCoordinates", latitude: m.lat, longitude: m.lng },
    openingHoursSpecification: openingHoursSpec(m.hours),
  };
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Free museums in NYC", item: `${SITE_URL}/` },
      { "@type": "ListItem", position: 2, name: `Free museums in ${m.borough}`, item: `${SITE_URL}/free-museums/${boroughSlug(m.borough)}/` },
      { "@type": "ListItem", position: 3, name: m.name, item: `${SITE_URL}/museums/${m.slug}/` },
    ],
  };

  return (
    <div className="page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/">Free museums in NYC</Link> / <Link href={`/free-museums/${boroughSlug(m.borough)}/`}>{m.borough}</Link> / <span aria-current="page">{m.name}</span>
      </nav>
      <div className="museum-top">
        <div className="museum-photo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photoFor(m)} alt={m.photoUrl ? `${m.name}, ${m.neighborhood || m.borough}` : ""} width={1200} height={900} />
          {m.featured && <span className="tag-featured">Featured · Paid</span>}
          <SaveHeart m={m} />
          {m.photoCredit && <span className="credit">Photo: {m.photoCredit}</span>}
        </div>
        <div className="museum-head">
          <span className={`badge ${badgeClass(m)}`}>{m.admissionType}</span>
          <h1>{m.name}</h1>
          <p className="muted" style={{ fontSize: 15 }}>{place(m)}</p>
          <div className="tags" style={{ margin: "10px 0" }}>
            <span className="tag">{m.category}</span>
            <OpenTag hours={m.hours} />
          </div>
          <Pills pills={m.pills} />
          <p className="lede">{m.description}</p>
          <div className="actions">
            <a className="btn" href={directionsUrl(m)} target="_blank" rel="noopener noreferrer">Directions</a>
            <a className="btn ghost" href={m.website} target="_blank" rel="noopener noreferrer">Official site</a>
            <ShareButton className="btn ghost" path={`/museums/${m.slug}/`} title={m.name} text={`${m.name}: ${m.admissionType.toLowerCase()} in ${m.neighborhood || m.borough}`} kind="museum" id={m.slug} />
          </div>
        </div>
      </div>

      <div className="museum-top" style={{ marginTop: 28 }}>
        <div className="facts" style={{ marginTop: 0 }}>
          <section className="panel" aria-labelledby="adm">
            <h2 id="adm">Admission</h2>
            <p style={{ margin: "0 0 8px" }}>Who gets in {m.admissionType === "Always Free" ? "free" : "for what they wish to pay"}: <span className="who">{m.whoQualifies}</span></p>
            <div className="note">{admissionLine(m)}</div>
            {m.admissionType === "Pay What You Wish" && (
              <p className="muted" style={{ marginTop: 8 }}>Pay what you wish means any amount is accepted. The posted price is only a suggestion.</p>
            )}
          </section>
          <section className="panel" aria-labelledby="hrs">
            <h2 id="hrs">Hours</h2>
            <HoursTable hours={m.hours} />
          </section>
          <section className="panel" aria-labelledby="getting">
            <h2 id="getting">Getting there</h2>
            <p style={{ margin: "0 0 10px" }}>{m.address}</p>
            {m.subwayLines.length > 0 ? (
              <>
                <p className="muted" style={{ marginBottom: 6 }}>Nearest subway lines</p>
                <Subway lines={m.subwayLines} />
              </>
            ) : (
              <p className="muted">No subway nearby. See the description above for bus or ferry directions.</p>
            )}
          </section>
        </div>
        <div className="facts" style={{ marginTop: 0 }}>
          <MiniMap m={m} />
          <p className="disclaimer">
            <strong>Confirm before you go.</strong> We last checked this museum&apos;s admission, address and hours on its own website on{" "}
            <strong>{fmtDate(m.lastVerified)}</strong>. Policies change, so check the <a href={m.website} target="_blank" rel="noopener noreferrer">official site</a> before your visit.{" "}
            <Link href={`/report/?museum=${m.slug}`}>Report an error</Link>
          </p>
        </div>
      </div>

      <SupportCard />

      <h2 className="section-title">More free museums nearby</h2>
      <CardGrid museums={nearby(all, m)} />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />
    </div>
  );
}
