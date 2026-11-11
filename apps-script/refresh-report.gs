/**
 * NYCFreeGuide - daily "auto refresh" email (Google Apps Script, same project as dcla-monitor.gs).
 *
 * Every morning at ~9 AM New York time it reads https://nycfreeguide.com/refresh-status.json (published by the
 * site itself after every refresh) and emails you:
 *   - whether each automatic update ran in the last day: libraries (NYPL, Brooklyn, Queens) and Shape Up classes,
 *     which job did it (GitHub for NYPL, Queens and Shape Up; your Mac for Brooklyn; both at 8:00 AM) and when the site was last published
 *   - what changed in the last day (branches closed / reopened, hours changes, new or removed branches)
 *   - any problems, and the list of libraries closed right now
 * It only reads the public site; it doesn't need any passwords or keys.
 *
 * This replaces library-monitor.gs (which read the library sites from Google's servers; Brooklyn blocks those).
 * Setup: add this as a file in Extensions > Apps Script, Save, then run `refreshReportSetup` once (see LAUNCH.md).
 */

const RR = {
  STATUS_URL: "https://nycfreeguide.com/refresh-status.json",
  SITE: "https://nycfreeguide.com",
  EMAIL_TO: "", // empty = the Google account that owns the script
  TIMEZONE: "America/New_York",
  HOUR: 9,
  MAX_AGE_HOURS: 26, // an update older than this counts as "didn't run"
};
const RR_NAMES = { NYPL: "NYPL (Manhattan, Bronx, Staten Island)", BPL: "Brooklyn", QPL: "Queens" };
const RR_SHORT = { NYPL: "NYPL", BPL: "Brooklyn", QPL: "Queens" };
const RR_BY = { mac: "your Mac", github: "GitHub", manual: "a manual run", "earlier run": "an earlier run" };

/* ------------------------------------------------------------------ */
/* Pure functions (no Google services) - tested locally with Node.     */
/* ------------------------------------------------------------------ */

const rrEsc_ = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const rrHoursAgo_ = (iso, now) => (iso ? (now.getTime() - new Date(iso).getTime()) / 3600000 : Infinity);

function rrWhen_(iso, now, fmt) {
  if (!iso) return "never";
  const h = rrHoursAgo_(iso, now);
  const ago = h < 1 ? "less than an hour ago" : h < 48 ? `${Math.round(h)} hours ago` : `${Math.round(h / 24)} days ago`;
  return `${fmt(new Date(iso))} (${ago})`;
}

/** status JSON + now -> { ok, problems: [], rows: [[label, value, ok]], changes: [], closed: [] } */
function rrAnalyze_(st, now, fmt) {
  const problems = [], rows = [];
  const lib = st.libraries || {};
  const checked = lib.systemsChecked || {};
  ["NYPL", "BPL", "QPL"].forEach((s) => {
    const c = checked[s] || {};
    const fresh = rrHoursAgo_(c.at, now) <= RR.MAX_AGE_HOURS;
    rows.push([`Libraries: ${RR_NAMES[s]}`, `${rrWhen_(c.at, now, fmt)} by ${RR_BY[c.by] || c.by || "?"}`, fresh]);
    if (!fresh) problems.push(s === "BPL"
      ? "Brooklyn libraries weren't updated in the last day. Only your Mac can read Brooklyn's site: was it off or asleep all day?"
      : `${RR_NAMES[s]} libraries weren't updated in the last day.`);
  });
  const mac = st.macRun;
  const macFresh = mac && rrHoursAgo_(mac.at, now) <= RR.MAX_AGE_HOURS;
  rows.push(["Mac job (Brooklyn libraries)", mac ? rrWhen_(mac.at, now, fmt) : "no run recorded yet", !!macFresh]);
  if (!macFresh) problems.push("The Mac job didn't run in the last day, so Brooklyn libraries weren't updated.");
  (mac && mac.problems || []).forEach((p) => problems.push(`Mac job: ${p}`));
  const shape = st.shapeUp;
  // GitHub reads NYC Parks' 14-day feed daily; the list gains a new day every morning, so it should change daily.
  const shapeFresh = !!shape && rrHoursAgo_(shape.generatedAt, now) <= RR.MAX_AGE_HOURS;
  rows.push(["Shape Up NYC classes (next 14 days)", shape ? `${shape.classes} classes (updated ${rrWhen_(shape.generatedAt, now, fmt)} by GitHub)` : "missing", !!shape && shape.classes >= 50 && shapeFresh]);
  if (!shape || shape.classes < 50) problems.push("The Shape Up class list looks empty or too small.");
  else if (!shapeFresh) problems.push("Shape Up classes weren't updated in the last day (check GitHub \u2192 Actions; the NYC Open Data feed may have been down).");
  rows.push(["Site last published", rrWhen_(st.publishedAt, now, fmt), rrHoursAgo_(st.publishedAt, now) <= RR.MAX_AGE_HOURS]);
  if (rrHoursAgo_(st.publishedAt, now) > RR.MAX_AGE_HOURS) problems.push("The site wasn't republished in the last day (check Vercel \u2192 Deployments).");
  const changes = (lib.changeLog || []).filter((c) => rrHoursAgo_(c.at, now) <= 24);
  return { ok: !problems.length, problems, rows, changes, closed: lib.closed || [], counts: lib.counts || {} };
}

function rrEmailHtml_(a, now, fmt) {
  const tick = (ok) => (ok ? '<span style="color:#0b6b34">\u2713</span>' : '<span style="color:#a8430c">\u26a0</span>');
  let h = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:14px;color:#0f1117;line-height:1.5">`;
  h += a.ok ? `<p><b>\u2713 All automatic updates ran.</b></p>` : `<p><b>\u26a0 ${a.problems.length} problem${a.problems.length === 1 ? "" : "s"}:</b></p><ul>${a.problems.map((p) => `<li>${rrEsc_(p)}</li>`).join("")}</ul>`;
  h += `<table style="border-collapse:collapse;font-size:14px">${a.rows.map((r) => `<tr><td style="padding:4px 10px 4px 0">${tick(r[2])} ${rrEsc_(r[0])}</td><td style="padding:4px 0;color:#4b5160">${rrEsc_(r[1])}</td></tr>`).join("")}</table>`;
  h += `<h3 style="margin:20px 0 6px">Library changes in the last day (${a.changes.length})</h3>`;
  h += a.changes.length
    ? `<ul>${a.changes.map((c) => `<li><a href="${RR.SITE}/libraries/${encodeURIComponent(c.slug)}/"><b>${rrEsc_(c.name)}</b></a> (${rrEsc_(RR_SHORT[c.system] || c.system)}): ${rrEsc_(c.text)}</li>`).join("")}</ul>`
    : `<p style="color:#4b5160">No changes. Hours and closures are the same as yesterday.</p>`;
  if (a.closed.length) {
    h += `<h3 style="margin:20px 0 6px;color:#4b5160">Closed right now (${a.closed.length} of ${(a.counts.NYPL || 0) + (a.counts.BPL || 0) + (a.counts.QPL || 0)})</h3>`;
    h += `<ul style="color:#4b5160">${a.closed.map((c) => `<li>${rrEsc_(c.name)} (${rrEsc_(RR_SHORT[c.system] || c.system)})${c.note ? ` \u2014 ${rrEsc_(c.note)}` : ""}</li>`).join("")}</ul>`;
  }
  h += `<p style="color:#8a8f9c;font-size:12px">GitHub updates NYPL, Queens and Shape Up NYC at 8:00 AM (it sometimes runs a few hours late); your Mac updates all libraries, including Brooklyn, at 8:00 AM (when it's on). Each update republishes the site.<br><a href="${RR.SITE}/libraries/">Libraries</a> \u00b7 <a href="${RR.SITE}/shape-up-nyc/">Shape Up NYC</a> \u00b7 <a href="https://github.com/TewanPothibutt/NYCFreeGuide/actions">GitHub runs</a> \u00b7 <a href="https://vercel.com/tewan-pothibutts-projects/nycfreeguide/deployments">Vercel deployments</a></p></div>`;
  return h;
}

/* ------------------------------------------------------------------ */
/* Google Apps Script glue.                                            */
/* ------------------------------------------------------------------ */

/** Run once: schedules the daily email and sends today's report right away. */
function refreshReportSetup() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === "refreshReport").forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("refreshReport").timeBased().atHour(RR.HOUR).nearMinute(0).everyDays(1).inTimezone(RR.TIMEZONE).create();
  // The library check is replaced by this report: stop it if it was installed.
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === "libraryDailyCheck").forEach((t) => ScriptApp.deleteTrigger(t));
  refreshReport();
}

/** The daily job (run by the trigger; you can also run it by hand). */
function refreshReport() {
  const now = new Date();
  const day = Utilities.formatDate(now, RR.TIMEZONE, "EEE MMM d");
  const fmt = (d) => Utilities.formatDate(d, RR.TIMEZONE, "EEE MMM d, h:mm a");
  let st;
  try {
    const res = UrlFetchApp.fetch(`${RR.STATUS_URL}?t=${now.getTime()}`, { muteHttpExceptions: true, followRedirects: true });
    if (res.getResponseCode() !== 200) throw new Error(`HTTP ${res.getResponseCode()}`);
    st = JSON.parse(res.getContentText());
  } catch (e) {
    rrMail_(`NYCFreeGuide auto refresh: \u26a0 couldn't read the site (${day})`,
      `<p>The daily report couldn't load <a href="${RR.STATUS_URL}">${RR.STATUS_URL}</a>: ${rrEsc_(e.message)}.</p><p>Check that <a href="${RR.SITE}">nycfreeguide.com</a> is up, and Vercel \u2192 Deployments.</p>`);
    return;
  }
  const a = rrAnalyze_(st, now, fmt);
  const changes = a.changes.length ? `, ${a.changes.length} library change${a.changes.length === 1 ? "" : "s"}` : "";
  rrMail_(`NYCFreeGuide auto refresh: ${a.ok ? "\u2713 all good" : `\u26a0 ${a.problems.length} problem${a.problems.length === 1 ? "" : "s"}`}${changes} (${day})`, rrEmailHtml_(a, now, fmt));
}

function rrMail_(subject, html) {
  const to = RR.EMAIL_TO || Session.getEffectiveUser().getEmail();
  MailApp.sendEmail({ to, subject, htmlBody: html, name: "NYCFreeGuide bot" });
}

// Node test hook (ignored by Apps Script).
if (typeof module !== "undefined") module.exports = { rrAnalyze_, rrEmailHtml_ };
