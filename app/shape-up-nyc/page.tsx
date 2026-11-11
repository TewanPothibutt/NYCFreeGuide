import type { Metadata } from "next";
import ShapeUpExplorer from "@/components/ShapeUpExplorer";
import { getShapeUp } from "@/lib/shapeup";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Free Fitness Classes in NYC: Shape Up NYC Schedule & Map",
  description:
    "Free yoga, Zumba, dance and strength classes in all five boroughs from NYC Parks' Shape Up NYC program. Filter by borough, day, time and class type, with a map.",
  alternates: { canonical: "/shape-up-nyc/" },
};

const PROGRAM_URL = "https://www.nycgovparks.org/programs/recreation/shape-up-nyc";

export default async function ShapeUpPage() {
  const data = await getShapeUp();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Free Shape Up NYC fitness classes",
    url: `${SITE_URL}/shape-up-nyc/`,
    description: "Free NYC Parks fitness classes in all five boroughs: yoga, dance fitness and strength training.",
  };
  return (
    <>
      <section className="su-hero">
        <div className="su-hero-inner">
          <div>
            <p className="su-eyebrow"><span className="su-new">New to the guide</span><span>Shape Up NYC</span></p>
            <h1>Move more. <span className="soft">Spend nothing.</span></h1>
            <p className="su-lede">
              Find your next free fitness class. Discover yoga, dance and strength workouts with NYC Parks&apos; Shape Up NYC program.
            </p>
            <div className="su-cta">
              <a href="#classes" className="btn su-btn">Find a class <span aria-hidden="true">↘</span></a>
              <a href="#how" className="su-link">How it works</a>
            </div>
          </div>
          <div className="su-ticket" aria-hidden="true">
            <span className="su-ticket-kicker">Your city. Your workout.</span>
            <span className="su-ticket-big">Show up.<br />Shape up.</span>
            <span className="su-ticket-small">Free fitness.<br />All five boroughs.</span>
            <span className="su-ticket-star">✳</span>
          </div>
        </div>
        <div className="su-strip">
          <span><b>✓ Free classes</b> $0 to join</span>
          <span><b>↗ Five boroughs</b> One city</span>
          <span><b>◎ Adults &amp; seniors</b> Find your fit</span>
          <a href={PROGRAM_URL} target="_blank" rel="noopener noreferrer" className="su-strip-src">Program by NYC Parks ↗</a>
        </div>
      </section>

      <ShapeUpExplorer data={data} />

      <section className="page su-how" id="how">
        <h2 className="section-title" style={{ marginTop: 24 }}>How it works</h2>
        <div className="su-steps">
          <div><b>1. Pick a class</b><p className="muted">Classes are led by certified instructors in parks, recreation centers, libraries and community spaces. Most run 45 to 60 minutes.</p></div>
          <div><b>2. Just show up</b><p className="muted">Shape Up NYC is free and open to adults 18+, with gentler options for seniors. No membership or sign-up needed for most classes. Bring water and comfortable shoes.</p></div>
          <div><b>3. Check before you go</b><p className="muted">Schedules change. Open the class on NYC Parks before heading out to confirm it&apos;s still on, especially in bad weather or on holidays.</p></div>
        </div>
        <p className="disclaimer" style={{ marginTop: 20 }}>
          Class listings for the next 14 days come from NYC Parks&apos; official{" "}
          <a href="https://data.cityofnewyork.us/d/w3wp-dpdi" target="_blank" rel="noopener noreferrer">public events feed on NYC Open Data</a>
          {" "}(see the <a href={data.source} target="_blank" rel="noopener noreferrer">full schedule on NYC Parks</a>), last refreshed {new Date(data.generatedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" })}.
          NYCFreeGuide is not affiliated with NYC Parks.
        </p>
      </section>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
