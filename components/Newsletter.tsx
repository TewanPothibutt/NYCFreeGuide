import { BEEHIIV_FORM_ID } from "@/lib/site";

/** PRD F10: Beehiiv signup. Set NEXT_PUBLIC_BEEHIIV_FORM_ID to turn on the live embed. */
export default function Newsletter({ compact = false }: { compact?: boolean }) {
  return (
    <section className="newsletter" aria-labelledby={compact ? undefined : "nl-title"} aria-label={compact ? "Newsletter signup" : undefined}>
      {!compact && <h2 id="nl-title">Free in NYC this week</h2>}
      <p>One short email every week: free museums, free events and new additions. No spam, unsubscribe anytime.</p>
      {BEEHIIV_FORM_ID ? (
        <iframe
          src={`https://embeds.beehiiv.com/${BEEHIIV_FORM_ID}?slim=true`}
          data-test-id="beehiiv-embed"
          title="Subscribe to the NYCFreeGuide newsletter"
          loading="lazy"
          scrolling="no"
        />
      ) : (
        <form aria-describedby="nl-soon">
          <label className="sr-only" htmlFor={compact ? "nl-email-f" : "nl-email"}>Email address</label>
          <input id={compact ? "nl-email-f" : "nl-email"} type="email" placeholder="you@example.com" disabled />
          <button className="btn" type="button" disabled>Subscribe</button>
          <small id="nl-soon" style={{ width: "100%", opacity: 0.8 }}>Signups open on launch day.</small>
        </form>
      )}
    </section>
  );
}
