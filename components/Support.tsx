// "Buy me a boba" support links (Ko-fi). Quiet by design: an inline card after a venue's details,
// and a small pill in the desktop header. No floating bars, nothing over maps or buttons.
import { KOFI_URL } from "@/lib/site";

type CardProps = { kicker?: string; title?: string; text?: string };

export function SupportCard({
  kicker,
  title = "Keep NYCFreeGuide free",
  text = "No ads, no paywalls. If this helped you plan a free afternoon in the city, consider buying the guide a boba.",
}: CardProps) {
  return (
    <aside className="support-card" aria-label="Support NYCFreeGuide">
      <span className="support-emoji" aria-hidden="true">🧋</span>
      <div className="support-text">
        {kicker && <span className="support-kicker">{kicker}</span>}
        <b>{title}</b>
        <p>{text}</p>
      </div>
      <a className="support-btn" href={KOFI_URL} target="_blank" rel="noopener noreferrer">Buy me a boba ($7) ↗</a>
    </aside>
  );
}

export function SupportPill() {
  return (
    <a className="support-pill hide-sm" href={KOFI_URL} target="_blank" rel="noopener noreferrer" title="Support NYCFreeGuide on Ko-fi">
      <span aria-hidden="true">🧋</span> Buy a boba
    </a>
  );
}
