"use client";
import { useEffect } from "react";

/** Waits a moment so the analytics page view for /go/<source> is sent, then forwards to the tagged home page. */
export default function GoRedirect({ to }: { to: string }) {
  useEffect(() => {
    const t = setTimeout(() => window.location.replace(to), 600);
    return () => clearTimeout(t);
  }, [to]);
  return null;
}
