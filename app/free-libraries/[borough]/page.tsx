import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import LibraryExplorer from "@/components/LibraryExplorer";
import SystemNotice from "@/components/SystemNotice";
import { getLibraries, getSystemNotices } from "@/lib/libraries";
import { SYSTEM_NAMES } from "@/lib/library-status";
import { BOROUGHS, SITE_URL } from "@/lib/site";

type Params = { params: Promise<{ borough: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => BOROUGHS.map((b) => ({ borough: b.slug }));

const display = (name: string) => (name === "Bronx" ? "the Bronx" : name);
const boroughFor = (slug: string) => BOROUGHS.find((b) => b.slug === slug);
const systemFor = (borough: string) => (borough === "Brooklyn" ? "BPL" : borough === "Queens" ? "QPL" : "NYPL");

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const b = boroughFor((await params).borough);
  if (!b) return {};
  const count = (await getLibraries()).filter((l) => l.borough === b.name).length;
  const title = `Public Libraries in ${display(b.name)}: Hours & Map`;
  const description = `All ${count} ${SYSTEM_NAMES[systemFor(b.name)]} branches in ${display(b.name)} on a map, with today's hours, open now, and branches closed for renovation.`;
  return { title, description, alternates: { canonical: `/free-libraries/${b.slug}/` }, openGraph: { title: `${title} | NYCFreeGuide`, description } };
}

export default async function BoroughLibrariesPage({ params }: Params) {
  const b = boroughFor((await params).borough);
  if (!b) notFound();
  const libraries = (await getLibraries()).filter((l) => l.borough === b.name);
  const closed = libraries.filter((l) => l.status === "closed").length;
  const sys = systemFor(b.name);
  const notices = await getSystemNotices(sys);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Public libraries in ${display(b.name)}`,
    itemListElement: libraries.map((l, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/libraries/${l.slug}/`, name: l.name })),
  };
  return (
    <>
      <div className="page" style={{ paddingBottom: 8 }}>
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/libraries/">Libraries in NYC</Link> / <span aria-current="page">{b.name}</span></nav>
        <div className="borough-head">
          <h1>Public Libraries in {display(b.name)}</h1>
          <p className="lede">
            {display(b.name).replace(/^the/, "The")} is served by the {SYSTEM_NAMES[sys]}. Every branch is free to visit, with free Wi-Fi, computers and programs for all ages.
            A library card is free for anyone who lives, works or goes to school in New York State.
          </p>
          <div className="tags">
            <span className="badge free">{libraries.length - closed} open branches</span>
            {closed > 0 && <span className="badge temp">{closed} temporarily closed</span>}
          </div>
          <SystemNotice notices={notices} />
        </div>
        <nav className="borough-links" aria-label="Other boroughs">
          {BOROUGHS.map((x) => (
            <Link key={x.slug} href={`/free-libraries/${x.slug}/`} aria-current={x.slug === b.slug ? "page" : undefined}>{x.name}</Link>
          ))}
        </nav>
      </div>
      <LibraryExplorer libraries={libraries} lockedBorough={b.name} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
