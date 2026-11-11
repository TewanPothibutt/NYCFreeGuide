import type { SystemNotice as Notice } from "@/lib/libraries";

/** Library-system outage banner (from data/library_overrides.json; only while that system's site can't be read). */
export default function SystemNotice({ notices }: { notices: Notice[] }) {
  if (!notices.length) return null;
  return (
    <>
      {notices.map((n) => (
        <aside key={n.system} className="sys-notice" role="note">
          <b>{n.title}</b>
          <p>
            {n.text}
            {n.url && <> <a href={n.url} target="_blank" rel="noopener noreferrer">Latest updates ↗</a></>}
          </p>
        </aside>
      ))}
    </>
  );
}
