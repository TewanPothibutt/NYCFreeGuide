import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import SystemNotice from "@/components/SystemNotice";
import { getLibraries, getSystemNotices } from "@/lib/libraries";
import { openingHoursSpec } from "@/lib/hours";
import { SYSTEM_NAMES, libDirections, libPlace } from "@/lib/library-status";
import { SITE_URL, boroughSlug } from "@/lib/site";
import type { Library } from "@/lib/types";
import Subway from "@/components/Subway";
import Pills from "@/components/Pills";
import ShareButton from "@/components/ShareButton";
import { LibraryGrid, LibraryHours, LibraryMiniMap, LibraryStatusBanner } from "@/components/LibraryClient";
import { SupportCard } from "@/components/Support";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getLibraries()).map((l) => ({ slug: l.slug }));
}

const find = async (slug: string) => (await getLibraries()).find((l) => l.slug === slug);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const l = await find((await params).slug);
  if (!l) return {};
  const where = `${l.neighborhood ? `${l.neighborhood}, ` : ""}${l.borough}`;
  const title = `${l.name} (${where}): Hours & Address`;
  const description = l.status === "closed"
    ? `${l.name} in ${where} is temporarily closed. ${l.statusNote.slice(0, 90)} Nearby open branches, address and subway.`
    : `${l.name} in ${where}: today's hours, full weekly schedule, address, subway lines and upcoming closures. Part of the ${SYSTEM_NAMES[l.system]}.`;
  return { title, description, alternates: { canonical: `/libraries/${l.slug}/` }, openGraph: { title: `${title} | NYCFreeGuide`, description, url: `/libraries/${l.slug}/`, images: [{ url: `/og/libraries/${l.slug}.png`, width: 1200, height: 630, alt: l.name }] }, twitter: { card: "summary_large_image", images: [`/og/libraries/${l.slug}.png`] } };
}

const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

function nearby(all: Library[], l: Library, n = 3) {
  const d = (x: Library) => (x.lat - l.lat) ** 2 + ((x.lng - l.lng) * 0.76) ** 2;
  return all.filter((x) => x.slug !== l.slug && x.status === "open").sort((a, b) => d(a) - d(b)).slice(0, n);
}

export default async function LibraryPage({ params }: Params) {
  const all = await getLibraries();
  const { slug } = await params;
  const l = all.find((x) => x.slug === slug);
  if (!l) notFound();
  const bSlug = boroughSlug(l.borough);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Library",
    name: l.name,
    url: `${SITE_URL}/libraries/${l.slug}/`,
    sameAs: l.website,
    telephone: l.phone || undefined,
    isAccessibleForFree: true,
    publicAccess: true,
    parentOrganization: { "@type": "Organization", name: SYSTEM_NAMES[l.system] },
    address: { "@type": "PostalAddress", streetAddress: l.address.split(",")[0], addressLocality: l.borough === "Manhattan" ? "New York" : l.borough, addressRegion: "NY", postalCode: l.address.match(/\b1\d{4}\b/)?.[0], addressCountry: "US" },
    geo: { "@type": "GeoCoordinates", latitude: l.lat, longitude: l.lng },
    openingHoursSpecification: l.status === "open" ? openingHoursSpec(l.hours) : undefined,
  };
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Libraries in NYC", item: `${SITE_URL}/libraries/` },
      { "@type": "ListItem", position: 2, name: `Libraries in ${l.borough}`, item: `${SITE_URL}/free-libraries/${bSlug}/` },
      { "@type": "ListItem", position: 3, name: l.name, item: `${SITE_URL}/libraries/${l.slug}/` },
    ],
  };

  return (
    <div className="page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/libraries/">Libraries in NYC</Link> / <Link href={`/free-libraries/${bSlug}/`}>{l.borough}</Link> / <span aria-current="page">{l.name}</span>
      </nav>
      <div className="museum-top">
        <div className="museum-head" style={{ order: 0 }}>
          <span className={`sys sys-${l.system.toLowerCase()}`}>{SYSTEM_NAMES[l.system]}</span>
          <h1>{l.name}</h1>
          <p className="muted" style={{ fontSize: 15 }}>{libPlace(l)}{l.type !== "Branch library" ? ` · ${l.type}` : ""}</p>
          <LibraryStatusBanner l={l} />
          <SystemNotice notices={await getSystemNotices(l.system)} />
          {l.status !== "closed" && <Pills pills={["No Ticket Needed"]} />}
          <p className="lede">Free to visit for everyone. Borrowing, Wi-Fi, computers, printing and programs for kids, teens and adults. A library card is free for New York State residents, workers and students.</p>
          <div className="actions">
            <a className="btn" href={libDirections(l)} target="_blank" rel="noopener noreferrer">Directions</a>
            <a className="btn ghost" href={l.website} target="_blank" rel="noopener noreferrer">Branch page</a>
            <ShareButton className="btn ghost" path={`/libraries/${l.slug}/`} title={l.name} text={`${l.name} (${l.system}), ${libPlace(l)}`} kind="library" id={l.slug} />
            {l.phone && <a className="btn ghost" href={`tel:${l.phone.replace(/\D/g, "")}`}>Call {l.phone}</a>}
          </div>
        </div>
        <LibraryMiniMap l={l} />
      </div>

      <div className="museum-top" style={{ marginTop: 28 }}>
        <div className="facts" style={{ marginTop: 0 }}>
          <section className="panel" aria-labelledby="hrs">
            <h2 id="hrs">Hours</h2>
            <LibraryHours l={l} />
          </section>
        </div>
        <div className="facts" style={{ marginTop: 0 }}>
          <section className="panel" aria-labelledby="getting">
            <h2 id="getting">Getting there</h2>
            <p style={{ margin: "0 0 4px" }}>{l.address}</p>
            {l.crossStreet && <p className="muted" style={{ margin: "0 0 10px" }}>{l.crossStreet}</p>}
            {l.subwayLines.length > 0 ? (
              <>
                <p className="muted" style={{ margin: "10px 0 6px" }}>Nearest subway lines</p>
                <Subway lines={l.subwayLines} />
              </>
            ) : (
              <p className="muted" style={{ marginTop: 10 }}>No subway station within about a 10-minute walk. Use Directions for bus routes.</p>
            )}
            {l.accessibility && <p className="muted" style={{ marginTop: 12 }}>♿ {l.accessibility}</p>}
          </section>
          <p className="disclaimer">
            <strong>Confirm before you go.</strong> Hours and closures come from the {SYSTEM_NAMES[l.system]} website and were last checked on{" "}
            <strong>{fmtDate(l.lastChecked)}</strong>. Libraries can close for weather or emergencies on short notice, so check the{" "}
            <a href={l.website} target="_blank" rel="noopener noreferrer">branch page</a> before your visit.{" "}
            <Link href={`/report/?museum=lib-${l.slug}`}>Report an error</Link>
          </p>
        </div>
      </div>

      <SupportCard />

      <h2 className="section-title">{l.status === "closed" ? "Open libraries nearby" : "More libraries nearby"}</h2>
      <LibraryGrid libraries={nearby(all, l)} />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }} />
    </div>
  );
}
