import Link from "next/link";
import { BOROUGHS } from "@/lib/site";
import Newsletter from "./Newsletter";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-inner">
        <div>
          <Newsletter compact />
        </div>
        <div>
          <h2>Free museums by borough</h2>
          <ul>
            {BOROUGHS.map((b) => (
              <li key={b.slug}><Link href={`/free-museums/${b.slug}/`}>Free Museums in {b.name === "Bronx" ? "the Bronx" : b.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Public libraries by borough</h2>
          <ul>
            <li><Link href="/libraries/">All NYC libraries (map)</Link></li>
            <li><Link href="/shape-up-nyc/">Free fitness classes (Shape Up NYC)</Link></li>
            {BOROUGHS.map((b) => (
              <li key={b.slug}><Link href={`/free-libraries/${b.slug}/`}>Libraries in {b.name === "Bronx" ? "the Bronx" : b.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2>NYCFreeGuide</h2>
          <ul>
            <li><Link href="/this-weekend/">Free this weekend</Link></li>
            <li><Link href="/about/">About &amp; data sources</Link></li>
            <li><Link href="/saved/">Saved museums &amp; libraries</Link></li>
            <li><Link href="/report/">Report an error</Link></li>
            <li><Link href="/privacy/">Privacy policy</Link></li>
          </ul>
        </div>
      </div>
      <div className="footer-legal">
        Museum list based on the NYC Department of Cultural Affairs&apos; Free and Suggested Admission list, checked against each museum&apos;s own website.
        Library hours and closures come from the New York Public Library, Brooklyn Public Library and Queens Public Library websites, checked daily.
        Policies and hours change, so confirm with the museum before you go. Featured listings are paid placements and are always labeled.
      </div>
    </footer>
  );
}
