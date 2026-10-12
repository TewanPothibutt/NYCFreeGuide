import Link from "next/link";
import Explorer from "@/components/Explorer";
import NearMeButton from "@/components/NearMeButton";
import TodayStrip from "@/components/TodayStrip";
import { getMuseums } from "@/lib/museums";
import { BOROUGHS, SITE_URL } from "@/lib/site";

export default async function Home() {
  const museums = await getMuseums();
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
      </section>
      <Explorer museums={museums} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
