import type { Metadata } from "next";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Privacy policy", alternates: { canonical: "/privacy/" } };

export default function Privacy() {
  return (
    <div className="page prose">
      <h1>Privacy policy</h1>
      <p className="muted">Last updated October 1, 2026</p>
      <p>NYCFreeGuide.com is a free guide with no user accounts. This page explains the small amount of data involved in using it.</p>

      <h2>Analytics</h2>
      <p>
        We use Vercel Web Analytics to count page views and see which pages are popular. It does not use cookies and does not collect
        personal information that identifies you. Data is aggregated and used only to improve the site.
      </p>

      <h2>Newsletter</h2>
      <p>
        If you subscribe to our weekly email, your email address is stored by our newsletter provider, Kit (kit.com), and used only to send you the newsletter.
        Every email has an unsubscribe link. We don&apos;t sell or share your address. See Kit&apos;s privacy policy for how they handle data.
      </p>

      <h2>Saved museums and location</h2>
      <p>
        Museums you save with the heart are stored in your own browser (local storage) and never sent to us. If you choose &quot;Nearest to me&quot;,
        your browser asks for your location; it&apos;s used on your device to sort the list and is not sent to or stored by us.
      </p>

      <h2>Maps and links</h2>
      <p>
        Map tiles load from OpenStreetMap servers and photos from Wikimedia, which receive standard web request data (like your IP address) when your browser loads them.
        Links to museum websites and Google Maps directions take you to sites with their own privacy policies.
      </p>

      <h2>Error reports</h2>
      <p>Error reports open your email app with a pre-filled message. We use what you send only to fix the listing and reply to you.</p>

      <h2>Contact</h2>
      <p>Questions: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
    </div>
  );
}
