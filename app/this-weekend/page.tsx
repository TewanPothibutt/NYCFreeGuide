import type { Metadata } from "next";
import Link from "next/link";
import Newsletter from "@/components/Newsletter";
import { place } from "@/components/museum-helpers";
import { SITE_URL } from "@/lib/site";
import { getWeekend } from "@/lib/weekend";

export async function generateMetadata(): Promise<Metadata> {
  const w = await getWeekend();
  const title = `Free Things to Do in NYC This Weekend (${w.range})`;
  const description = `${w.museums.length} free and pay-what-you-wish museums open this weekend, ${w.classTotal} free Shape Up NYC fitness classes, and library closures to know about. Updated daily.`;
  return { title, description, alternates: { canonical: "/this-weekend/" }, openGraph: { title: `${title} | NYCFreeGuide`, description, url: "/this-weekend/" } };
}

const CLASSES_PER_DAY = 12;

export default async function ThisWeekend() {
  const w = await getWeekend();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `Free museums open in NYC this weekend (${w.range})`,
    itemListElement: w.museums.map((x, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}/museums/${x.m.slug}/`, name: x.m.name })),
  };
  return (
    <div className="page wk">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Free NYC</Link> / <span aria-current="page">This weekend</span></nav>
      <h1>Free in NYC this weekend <span className="soft">{w.range}</span></h1>
      <p className="lede">
        {w.museums.length} free and pay-what-you-wish museums are open, plus {w.classTotal} free outdoor and indoor fitness classes.
        Updated every morning. Hours can change, so check the museum&apos;s page before you go.
      </p>

      {w.libraryNotes.length > 0 && (
        <aside className="sys-notice" role="note">
          <b>Heads up</b>
          {w.libraryNotes.map((n) => <p key={n}>{n}</p>)}
        </aside>
      )}

      {w.lateNights.length > 0 && (
        <section aria-labelledby="late">
          <h2 id="late" className="section-title">Late nights</h2>
          <ul className="wk-list">
            {w.lateNights.map(({ m, slots }) => (
              <li key={m.slug}>
                <Link href={`/museums/${m.slug}/`}><b>{m.name}</b></Link>
                <span className="muted">{slots.filter((s) => s.late).map((s) => `${s.day.short} ${s.text}`).join(" · ")} · {place(m)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="museums">
        <h2 id="museums" className="section-title">Free museums open this weekend</h2>
        <ul className="wk-list">
          {w.museums.map(({ m, slots }) => (
            <li key={m.slug}>
              <Link href={`/museums/${m.slug}/`}><b>{m.name}</b></Link>
              <span className="wk-tag">{m.admissionType === "Always Free" ? "Free" : m.whoQualifies === "Everyone" ? "Pay what you wish" : `Pay what you wish · ${m.whoQualifies}`}</span>
              <span className="muted">{slots.map((s) => `${s.day.short} ${s.text}`).join(" · ")} · {place(m)}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="classes">
        <h2 id="classes" className="section-title">Free fitness classes</h2>
        <p className="muted">Shape Up NYC classes from NYC Parks: free, no sign-up needed for most. <Link href="/shape-up-nyc/">See every class and the map</Link>.</p>
        {w.classes.map(({ day, list }) => (
          <div key={day.iso} className="wk-day">
            <h3>{day.label} <span className="soft">{list.length} classes</span></h3>
            {list.length === 0 ? <p className="muted">No classes listed.</p> : (
              <ul className="wk-list">
                {list.slice(0, CLASSES_PER_DAY).map((c) => (
                  <li key={c.id}>
                    <a href={c.url} target="_blank" rel="noopener noreferrer"><b>{c.time}</b> {c.title}</a>
                    <span className="muted">{c.park}{c.borough ? ` · ${c.borough}` : ""}</span>
                  </li>
                ))}
                {list.length > CLASSES_PER_DAY && <li><Link href="/shape-up-nyc/">+ {list.length - CLASSES_PER_DAY} more classes on {day.name}</Link></li>}
              </ul>
            )}
          </div>
        ))}
      </section>

      <Newsletter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </div>
  );
}
