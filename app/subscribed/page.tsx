import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "You're subscribed!", robots: { index: false }, alternates: { canonical: "/subscribed/" } };

/** Where Kit sends people after they click "confirm" in the signup email. */
export default function Subscribed() {
  return (
    <div className="page prose" style={{ maxWidth: 640 }}>
      <h1>You&apos;re subscribed! 🎉</h1>
      <p className="lede">Thanks for confirming. Your first &ldquo;Free in NYC this weekend&rdquo; email arrives on Thursday.</p>
      <p>Can&apos;t wait until then? Here&apos;s what&apos;s free right now:</p>
      <ul>
        <li><Link href="/this-weekend/">Free things to do this weekend</Link></li>
        <li><Link href="/">Every free and pay-what-you-wish museum, on a map</Link></li>
        <li><Link href="/shape-up-nyc/">Free fitness classes near you</Link></li>
        <li><Link href="/libraries/">Public libraries and today&apos;s hours</Link></li>
      </ul>
      <p className="muted">Tip: add hello@nycfreeguide.com to your contacts so the email doesn&apos;t land in spam.</p>
    </div>
  );
}
