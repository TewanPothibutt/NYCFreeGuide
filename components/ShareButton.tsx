"use client";
import { useEffect, useState } from "react";
import { trackEvent, type ListingKind } from "@/lib/analytics";
import { SITE_URL } from "@/lib/site";

type Props = {
  /** Site path, e.g. "/museums/queens-museum/". */
  path: string;
  title: string;
  text?: string;
  kind: ListingKind;
  id: string;
  className?: string;
};

/** Clipboard API first; the old execCommand route for browsers/embeds that block it. */
async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Native share sheet on phones; copies the link everywhere else. */
export default function ShareButton({ path, title, text, kind, id, className = "share-btn" }: Props) {
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!msg) return;
    // A bare URL means copying failed: leave it up long enough to select by hand.
    const t = setTimeout(() => setMsg(""), msg.startsWith("http") ? 8000 : 2500);
    return () => clearTimeout(t);
  }, [msg]);

  async function share() {
    const url = `${SITE_URL}${path}`;
    const coarse = typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;
    if (coarse && typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        trackEvent("share", { method: "native", kind, id });
      } catch {
        // Cancelled share sheet: not a share.
      }
      return;
    }
    if (await copy(url)) {
      setMsg("Link copied");
      trackEvent("share", { method: "copy", kind, id });
    } else {
      setMsg(url);
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={share} aria-label={`Share ${title}`}>
        <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
          <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Share
      </button>
      {msg && <span className="toast" role="status">{msg}</span>}
    </>
  );
}
