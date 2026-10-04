import Explorer from "@/components/Explorer";
import { getMuseums } from "@/lib/museums";
import { SITE_URL } from "@/lib/site";

export default async function Home() {
  const museums = await getMuseums();
  const free = museums.filter((m) => m.admissionType === "Always Free").length;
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
            <span className="eyebrow"><i aria-hidden="true" />Checked against each museum&apos;s own website</span>
            <h1>Free museums.<br /><span className="soft">Every borough.</span></h1>
            <p>New York City museums that are always free or pay what you wish, with hours, subway lines and who gets in.</p>
          </div>
          <div className="stats">
            <div className="stat"><b>{museums.length}</b><span>museums</span></div>
            <div className="stat"><b>{free}</b><span>always free</span></div>
            <div className="stat"><b>5</b><span>boroughs</span></div>
          </div>
        </div>
      </section>
      <Explorer museums={museums} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
