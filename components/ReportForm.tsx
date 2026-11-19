"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { CONTACT_EMAIL } from "@/lib/site";
import { trackEvent } from "@/lib/analytics";

const PROBLEMS = ["Hours are wrong", "Admission / price is wrong", "Address or map pin is wrong", "Museum or library is closed", "Photo problem", "Something else", "Featured listing or sponsorship inquiry"];

export default function ReportForm({ museums }: { museums: { slug: string; name: string; path: string }[] }) {
  const params = useSearchParams();
  const [museum, setMuseum] = useState(params.get("museum") ?? "");
  const [problem, setProblem] = useState(PROBLEMS[0]);
  const [details, setDetails] = useState("");
  const [sent, setSent] = useState(false);
  const picked = museums.find((m) => m.slug === museum);
  const name = picked?.name ?? "General";

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const subject = `[NYCFreeGuide] ${problem}: ${name}`;
    const body = `Place: ${name}${picked ? ` (${picked.path})` : ""}\nProblem: ${problem}\n\nDetails:\n${details}\n`;
    trackEvent("flag", { kind: museum.startsWith("lib-") ? "library" : museum ? "museum" : "general", id: museum || "general", problem });
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setSent(true);
  }

  return (
    <form className="form" onSubmit={submit}>
      <label>
        Museum or library
        <select value={museum} onChange={(e) => setMuseum(e.target.value)}>
          <option value="">General / not about one place</option>
          {museums.map((m) => <option key={m.slug} value={m.slug}>{m.name}</option>)}
        </select>
      </label>
      <label>
        What&apos;s wrong?
        <select value={problem} onChange={(e) => setProblem(e.target.value)}>
          {PROBLEMS.map((p) => <option key={p}>{p}</option>)}
        </select>
      </label>
      <label>
        Details
        <textarea rows={5} required value={details} onChange={(e) => setDetails(e.target.value)} placeholder="What did you see, and where? A link to the museum's page helps." />
      </label>
      <div>
        <button className="btn" type="submit">Send report</button>
      </div>
      {sent && (
        <p role="status" className="muted">
          Your email app should open with the report filled in. If it didn&apos;t, email us at <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
        </p>
      )}
    </form>
  );
}
