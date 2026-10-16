import Link from "next/link";
import Explorer from "@/components/Explorer";
import NearMeButton from "@/components/NearMeButton";
import TodayStrip from "@/components/TodayStrip";
import { getMuseums } from "@/lib/museums";
import { getLibraries } from "@/lib/libraries";
import { BOROUGHS, SITE_URL } from "@/lib/site";

export default async function Home() {
  const museums = await getMuseums();
  const libraryCount = (await getLibraries()).length;
  const counts = Object.fromEntries(BOROUGHS.map((b) => [b.name, museums.filter((m) => m.borough === b.name).length]));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "NYCFreeGuide",
    url: SITE_URL,
    description: "Always-free and pay-what-you-wish museums in New York City, on one map.",
  };
  return (
    <>
      {/* Above the fold: one obvious first click — a borough, "near me", or a museum open today. */}
      <section className="hero">
        <div className="hero-inner">
          <h1>Free museums. <span className="soft">Every borough.</span></h1>
          <p>{museums.length} New York City museums that are always free or pay what you wish, checked against each museum&apos;s own website.</p>
          <nav className="borough-buttons" aria-label="Browse by borough">
            {BOROUGHS.map((b) => (
              <Link key={b.slug} href={`/free-museums/${b.slug}/`} className="borough-btn">
                {b.name}<span>{counts[b.name]}</span>
              </Link>
            ))}
            <NearMeButton />
          </nav>
        </div>
        <TodayStrip museums={museums} />
        <div className="home-libs">
          <Link href="/libraries/">
            <span className="new">New</span>
            <strong>All {libraryCount} public libraries</strong>
            <span className="sub">NYPL, Brooklyn and Queens branches on one map, with today&apos;s hours and closures.</span>
            <span className="arrow">See libraries →</span>
          </Link>
        </div>
        <div className="home-libs">
          <Link href="/shape-up-nyc/">
            <span className="new">New</span>
            <strong>Free fitness classes</strong>
            <span className="sub">Yoga, Zumba and strength classes from NYC Parks&apos; Shape Up NYC, in all five boroughs.</span>
            <span className="arrow">Find a class →</span>
          </Link>
        </div>
      </section>
      <Explorer museums={museums} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
