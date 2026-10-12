import type { Metadata } from "next";
import Link from "next/link";
import { getMuseums } from "@/lib/museums";

export const metadata: Metadata = {
  title: "About NYCFreeGuide and our data sources",
  description: "How NYCFreeGuide finds and checks free and pay-what-you-wish museums in New York City, and where the data comes from.",
  alternates: { canonical: "/about/" },
};

export default async function About() {
  const n = (await getMuseums()).length;
  return (
    <div className="page prose">
      <h1>About NYCFreeGuide</h1>
      <p>
        NYCFreeGuide is a map-and-list guide to New York City museums that are <strong>always free</strong> or <strong>pay what you wish</strong>.
        It&apos;s built for New Yorkers looking for something to do this weekend without spending money. Right now it lists {n} museums, galleries and historic sites across all five boroughs.
      </p>

      <h2>What the badges mean</h2>
      <p><span className="badge free">Always Free</span> No charge, ever, for the group listed on the museum&apos;s page.</p>
      <p><span className="badge pwyw">Pay What You Wish</span> There&apos;s a suggested price, but any amount is accepted. Some museums offer this only to NYC or New York State residents, so check who qualifies on each page.</p>
      <p>We don&apos;t list museums that are free only on certain days or hours yet (like Friday nights at some big museums).</p>

      <h2>Where the data comes from</h2>
      <p>
        Our starting list is the NYC Department of Cultural Affairs (DCLA) list of museums with free and suggested admission (last updated July 2026).
        Before any museum goes live, we check its admission policy, address and hours on the museum&apos;s own website and record the date. Every museum is re-checked monthly.
      </p>
      <p>
        <strong>Public libraries</strong> (<Link href="/libraries/">see the map</Link>) come from the three library systems&apos; own websites: the New York Public Library
        (Manhattan, the Bronx and Staten Island), Brooklyn Public Library and Queens Public Library. Hours, renovation closures and holiday closings are checked every day.
        Neighborhood names come from NYC Planning&apos;s GeoSearch and subway lines from the MTA&apos;s station list.
      </p>
      <p>Map data &copy; OpenStreetMap contributors. Photos come from Wikimedia Commons and are credited on each image under their licenses.</p>

      <h2>Confirm before you go</h2>
      <p className="disclaimer">
        Admission policies, hours and exhibitions change, and galleries often close between shows. Always confirm with the museum before your visit.
        Spotted something wrong? <Link href="/report/">Tell us</Link> and we&apos;ll fix it within 48 hours.
      </p>

      <h2>Featured listings</h2>
      <p>Some listings may be marked <strong>Featured</strong>. These are paid placements, always labeled, and shown first. Payment never changes the admission information we publish.</p>

      <h2>Contact</h2>
      <p>Businesses interested in a Featured listing or newsletter sponsorship can reach us through the <Link href="/report/">contact form</Link>.</p>
    </div>
  );
}
