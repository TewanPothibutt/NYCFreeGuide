"use client";
import { trackEvent, type ListingKind } from "@/lib/analytics";
import { googleCalUrl, icsText, type CalEvent } from "@/lib/calendar";

/** "Remind me" (.ics download, best on iPhone/Mac/Outlook) plus "Google Calendar" (best on Android). */
export default function CalendarButtons({ event, kind }: { event: CalEvent; kind: ListingKind }) {
  function downloadIcs() {
    const blob = new Blob([icsText(event)], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${event.uid}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    trackEvent("calendar_add", { method: "ics", kind, id: event.uid });
  }
  return (
    <span className="cal-btns">
      <button type="button" className="cal-btn" onClick={downloadIcs} aria-label={`Remind me: add ${event.title} to my calendar`}>
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        Remind me
      </button>
      <a
        className="cal-btn"
        href={googleCalUrl(event)}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackEvent("calendar_add", { method: "google", kind, id: event.uid })}
        aria-label={`Add ${event.title} to Google Calendar`}
      >
        Google Calendar
      </a>
    </span>
  );
}
