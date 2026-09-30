import Explorer from "@/components/Explorer";
import HeroArt from "@/components/HeroArt";
import { getMuseums } from "@/lib/museums";
import { SITE_URL } from "@/lib/site";

export default async function Home() {
  const museums = await getMuseums();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "NYCFreeGuide",
    url: SITE_URL,
    description: "Always-free and pay-what-you-wish museums in New York City, on one map.",
  };
  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div>
            <h1>Free museums.<br />Every borough.</h1>
            <p>{museums.length} New York City museums that are always free or pay what you wish, with hours, subway lines and who gets in.</p>
          </div>
        </div>
        <HeroArt />
      </section>
      <Explorer museums={museums} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
