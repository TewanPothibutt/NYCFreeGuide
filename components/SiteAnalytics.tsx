"use client";
import { Analytics } from "@vercel/analytics/next";
import { useEffect, useState } from "react";

// Vercel's documented opt-out flag (https://vercel.com/docs/analytics/using-web-analytics).
const OPT_OUT_KEY = "va-disable";

/**
 * Vercel Web Analytics, minus your own visits.
 * Open https://nycfreeguide.com/?notrack=1 once on each of your devices/browsers to stop counting yourself;
 * ?notrack=0 turns counting back on.
 */
export default function SiteAnalytics() {
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("notrack");
    if (p === null) return;
    try {
      if (p === "0") { localStorage.removeItem(OPT_OUT_KEY); setNotice("Your visits on this browser are counted again."); }
      else { localStorage.setItem(OPT_OUT_KEY, "1"); setNotice("Your visits on this browser won't be counted in analytics."); }
    } catch {
      setNotice("Couldn't save the setting (private browsing?).");
    }
    const t = setTimeout(() => setNotice(""), 6000);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <Analytics
        beforeSend={(event) => {
          try {
            if (localStorage.getItem(OPT_OUT_KEY)) return null;
            if (new URLSearchParams(window.location.search).has("notrack")) return null;
          } catch {}
          return event;
        }}
      />
      {notice && <div className="toast" role="status">{notice}</div>}
    </>
  );
}
