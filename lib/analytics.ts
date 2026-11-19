"use client";
import { track } from "@vercel/analytics";

/**
 * The custom events the site sends. Keep this list short and the names stable,
 * so week-over-week numbers in Vercel Analytics → Events stay comparable.
 *
 * - share:        Share button used (method = native | copy)
 * - calendar_add: "Remind me" (.ics) or "Google Calendar" used (method = ics | google)
 * - flag:         someone reports a problem with a listing
 * - route_view:   a walking route page is opened (/guides/[slug])
 */
export type EventName = "share" | "calendar_add" | "flag" | "route_view";

export type ListingKind = "museum" | "library" | "class" | "route";

type Props = Record<string, string | number | boolean | null>;

/**
 * Send one custom event. Respects the ?notrack=1 opt-out (SiteAnalytics' beforeSend drops it)
 * and never throws: analytics must not break a button.
 */
export function trackEvent(name: EventName, props: Props = {}) {
  try {
    track(name, props);
  } catch {}
}
