import type { Metadata } from "next";
import Link from "next/link";
import LibraryExplorer from "@/components/LibraryExplorer";
import { NearestLibraryButton } from "@/components/LibraryClient";
import SystemNotice from "@/components/SystemNotice";
import { getLibraries, getSystemNotices } from "@/lib/libraries";
import { BOROUGHS, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Free Public Libraries in NYC: Map, Hours & Closures",
  description:
    "Every public library branch in New York City on one map: New York Public Library, Brooklyn Public Library and Queens Public Library. Hours, open now, and branches closed for renovation.",
  alternates: { canonical: "/libraries/" },
};

export default async function LibrariesPage() {
  const libraries = await getLibraries();
  const notices = await getSystemNotices();
  const counts = Object.fromEntries(BOROUGHS.map((b) => [b.name, libraries.filter((l) => l.borough === b.name).length]));
  const closed = libraries.filter((l) => l.status === "closed").length;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Public libraries in New York City",
    url: `${SITE_URL}/libraries/`,
    description: "All NYPL, Brooklyn Public Library and Queens Public Library branches, with hours and closures.",
  };
  return (
    <>
      <section className="hero">
        <div className="hero-inner" style={{ paddingBottom: 22 }}>
          <h1>Free libraries. <span className="soft">Every borough.</span></h1>
          <p>
            All {libraries.length} public library branches in New York City, free for everyone. Hours and closures come from the
            New York Public Library, Brooklyn Public Library and Queens Public Library websites and are checked every day.
            {closed > 0 && <> {closed} branches are closed for renovation or repairs right now.</>}
          </p>
          <nav className="borough-buttons" aria-label="Libraries by borough">
            {BOROUGHS.map((b) => (
              <Link key={b.slug} href={`/free-libraries/${b.slug}/`} className="borough-btn">
                {b.name}<span>{counts[b.name]}</span>
              </Link>
            ))}
            <NearestLibraryButton />
          </nav>
          <SystemNotice notices={notices} />
        </div>
      </section>
      <LibraryExplorer libraries={libraries} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
