"use client";
import { useId, useState } from "react";
import { KIT_FORM_ID } from "@/lib/site";

const ACTION = `https://app.kit.com/forms/${KIT_FORM_ID}/subscriptions`;

/** PRD F10: weekly email signup. Posts straight to our Kit form (free plan, double opt-in).
 *  Without JavaScript the form still works: it submits to Kit and shows Kit's confirmation page. */
export default function Newsletter({ compact = false }: { compact?: boolean }) {
  const id = useId();
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    if (data.get("website")) return setState("done"); // honeypot: bots fill every field
    data.delete("website");
    setState("sending");
    try {
      const res = await fetch(ACTION, { method: "POST", body: data, headers: { Accept: "application/json" } });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.status !== "failed") {
        setState("done");
        form.reset();
      } else {
        setMsg(json?.errors?.messages?.join(" ") || "That didn't work. Check the email address and try again.");
        setState("error");
      }
    } catch {
      setMsg("Couldn't reach the signup service. Please try again in a minute.");
      setState("error");
    }
  }

  return (
    <section className="newsletter" aria-labelledby={compact ? undefined : `${id}-t`} aria-label={compact ? "Newsletter signup" : undefined}>
      {!compact && <h2 id={`${id}-t`}>Free in NYC this week</h2>}
      <p>One short email every Thursday: free museums, classes and events for the weekend. No spam, unsubscribe anytime.</p>
      {state === "done" ? (
        <p className="nl-done" role="status"><b>Almost done!</b> Check your inbox and tap the link to confirm your subscription.</p>
      ) : (
        <form action={ACTION} method="post" onSubmit={onSubmit} aria-describedby={state === "error" ? `${id}-e` : undefined}>
          <label className="sr-only" htmlFor={`${id}-email`}>Email address</label>
          <input id={`${id}-email`} name="email_address" type="email" required autoComplete="email" placeholder="you@example.com" />
          <input className="nl-hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
          <button className="btn" type="submit" disabled={state === "sending"}>{state === "sending" ? "Subscribing…" : "Subscribe"}</button>
          {state === "error" && <small id={`${id}-e`} role="alert" style={{ width: "100%" }}>{msg}</small>}
        </form>
      )}
    </section>
  );
}
