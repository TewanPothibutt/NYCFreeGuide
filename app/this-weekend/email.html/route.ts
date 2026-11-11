// The weekly email, ready to paste into a Kit broadcast. Live URL: /this-weekend/email/ (Vercel hides .html addresses). Plain inline-styled HTML (email clients ignore stylesheets).
// apps-script/weekly-digest.gs emails it to Tewan every Thursday morning.
import { place } from "@/components/museum-helpers";
import { SITE_URL } from "@/lib/site";
import { getWeekend } from "@/lib/weekend";

export const dynamic = "force-static";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const MUSEUMS = 10, LATE = 5, CLASSES = 3;

export async function GET() {
  const w = await getWeekend();
  const utm = (path: string) => `${SITE_URL}${path}?utm_source=newsletter&utm_medium=email&utm_campaign=weekend-${w.slug}`;
  const a = (href: string, text: string) => `<a href="${esc(href)}" style="color:#1d4ed8;text-decoration:none">${text}</a>`;
  const h2 = (t: string) => `<h2 style="font-size:18px;margin:28px 0 8px">${t}</h2>`;
  const li = (inner: string) => `<li style="margin:0 0 10px">${inner}</li>`;
  const ul = (items: string[]) => `<ul style="padding-left:18px;margin:0">${items.join("")}</ul>`;
  const pwyw = (m: { admissionType: string; whoQualifies: string }) =>
    m.admissionType === "Always Free" ? "" : ` <span style="color:#6b7280">(pay what you wish${m.whoQualifies !== "Everyone" ? `, ${esc(m.whoQualifies)}` : ""})</span>`;
  const grey = (t: string) => `<br><span style="color:#6b7280;font-size:14px">${esc(t)}</span>`;

  const parts: string[] = [];
  parts.push(`<h1 style="font-size:24px;margin:0 0 4px">Free in NYC this weekend</h1><p style="color:#6b7280;margin:0 0 16px">${esc(w.range)}</p>`);
  parts.push(`<p style="margin:0 0 8px">${w.museums.length} free and pay-what-you-wish museums are open this weekend, plus ${w.classTotal} free fitness classes. Here are the highlights.</p>`);
  if (w.libraryNotes.length)
    parts.push(`<div style="border-left:3px solid #d99a1e;background:#fdf6e9;padding:10px 14px;margin:16px 0"><b>Heads up</b>${w.libraryNotes.map((n) => `<p style="margin:4px 0 0">${esc(n)}</p>`).join("")}</div>`);
  if (w.lateNights.length) {
    parts.push(h2("Late nights"));
    parts.push(ul(w.lateNights.slice(0, LATE).map(({ m, slots }) =>
      li(`${a(utm(`/museums/${m.slug}/`), `<b>${esc(m.name)}</b>`)}${pwyw(m)}${grey(`${slots.filter((s) => s.late).map((s) => `${s.day.short} ${s.text}`).join(" · ")} · ${place(m)}`)}`))));
  }
  parts.push(h2("Free museums to visit this weekend"));
  parts.push(ul((w.highlights.length >= 5 ? w.highlights : w.museums.slice(0, MUSEUMS)).map(({ m, slots }) =>
    li(`${a(utm(`/museums/${m.slug}/`), `<b>${esc(m.name)}</b>`)}${pwyw(m)}${grey(`${slots.map((s) => `${s.day.short} ${s.text}`).join(" · ")} · ${place(m)}`)}`))));
  parts.push(`<p style="margin:8px 0 0">${a(utm("/this-weekend/"), `See all ${w.museums.length} museums open this weekend &rarr;`)}</p>`);
  parts.push(h2("Free fitness classes"));
  parts.push(`<p style="margin:0 0 8px">Shape Up NYC classes from NYC Parks are free, and most need no sign-up.</p>`);
  parts.push(ul(w.classes.filter((c) => c.list.length).map(({ day, list }) =>
    li(`<b>${esc(day.name)}</b>: ${list.length} classes, including ${(c0 => c0.length ? c0 : list.slice(0, CLASSES))(w.classes.find((x) => x.day.iso === day.iso)!.picks).map((c) => `${a(c.url, esc(c.title))} (${esc(c.time)}, ${esc(c.park)})`).join("; ")}`))));
  parts.push(`<p style="margin:8px 0 0">${a(utm("/shape-up-nyc/"), "Find a class near you &rarr;")}</p>`);
  parts.push(`<p style="margin:28px 0 0">Have a great weekend!<br>NYCFreeGuide &middot; ${a(utm("/"), "nycfreeguide.com")}</p>`);
  parts.push(`<p style="color:#9ca3af;font-size:12px;margin:16px 0 0">Hours can change. Check a place's page before you go. Spot a mistake? Just reply to this email.</p>`);

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Free in NYC this weekend (${esc(w.range)})</title></head>
<body style="margin:0;background:#fff"><div style="max-width:600px;margin:0 auto;padding:24px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:16px;line-height:1.5;color:#111827">
${parts.join("\n")}
</div></body></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex" } });
}
