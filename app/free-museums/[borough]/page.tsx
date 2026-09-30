import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Explorer from "@/components/Explorer";
import BoroughArt from "@/components/BoroughArt";
import { getMuseums } from "@/lib/museums";
import { BOROUGHS, BOROUGH_INTROS, SITE_URL } from "@/lib/site";

type Params = { params: Promise<{ borough: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => BOROUGHS.map((b) => ({ borough: b.slug }));

const display = (name: string) => (name === "Bronx" ? "the Bronx" : name);
const boroughFor = (slug: string) => BOROUGHS.find((b) => b.slug === slug);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const b = boroughFor((await params).borough);
  if (!b) return {};
  const count = (await getMuseums()).filter((m) => m.borough === b.name).length;
  const title = `Free Museums in ${display(b.name)}`;
  const description = `${count} always-free and pay-what-you-wish museums in ${display(b.name)}, on a map with hours, subway lines and who gets in free.`;
  return { title, description, alternates: { canonical: `/free-museums/${b.slug}/` }, openGraph: { title: `${title} | NYCFreeGuide`, description } };
}

export default async function BoroughPage({ params }: Params) {
  const b = boroughFor((await params).borough);
  if (!b) notFound();
  const museums = (await getMuseums()).filter((m) => m.borough === b.name);
  const free = museums.filter((m) => m.admissionType === "Always Free").length;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Free museums in ${display(b.name)}`,
    itemListElement: museums.map((m, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/museums/${m.slug}/`, name: m.name })),
  };
  return (
    <>
      <div className="page" style={{ paddingBottom: 8 }}>
        <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Free museums in NYC</Link> / <span aria-current="page">{b.name}</span></nav>
        <div className="borough-banner">
          <BoroughArt borough={b.name} />
          <h1>Free Museums in {display(b.name)}</h1>
        </div>
        <p className="prose" style={{ fontSize: 17, margin: "0 0 8px" }}>{BOROUGH_INTROS[b.name]}</p>
        <p className="muted" style={{ marginBottom: 16 }}>
          {free} always free · {museums.length - free} pay what you wish
        </p>
        <nav className="borough-links" aria-label="Other boroughs">
          {BOROUGHS.map((x) => (
            <Link key={x.slug} href={`/free-museums/${x.slug}/`} aria-current={x.slug === b.slug ? "page" : undefined}>{x.name}</Link>
          ))}
        </nav>
      </div>
      <Explorer museums={museums} lockedBorough={b.name} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}
