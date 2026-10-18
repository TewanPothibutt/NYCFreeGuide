/**
 * NYCFreeGuide - daily public library check (Phase 2). Google Apps Script, same project as dcla-monitor.gs.
 *
 * Every morning at ~8 AM New York time it:
 *   1. Reads every branch from the three library systems' own websites:
 *        NYPL  drupal.nypl.org JSON (the data behind nypl.org/locations): hours, closings
 *        BPL   bklynlibrary.org/locations/closings + each branch page: hours, renovation list, holidays
 *        QPL   queenslibrary.org/special-alerts + each branch page: hours, branch alerts
 *   2. Compares with yesterday's copy (hidden tab "Library snapshot")
 *   3. Emails a separate summary: "0 library changes today" or what changed:
 *        closed today (holidays, emergencies), newly closed / reopened branches, hours changes,
 *        new or removed branches, and the full list of branches that are closed right now.
 *   4. Logs each run in the "Library log" tab.
 * It never changes the website. To publish changes: run `npm run libraries` on the Mac, then deploy (LAUNCH.md).
 *
 * Setup: add this as a second file in Extensions > Apps Script, Save, then run `librarySetup` once.
 */

const LIB = {
  EMAIL_TO: "", // empty = the Google account that owns the script
  TIMEZONE: "America/New_York",
  HOUR: 8,
  SNAPSHOT_SHEET: "Library snapshot",
  LOG_SHEET: "Library log",
  NYPL_API: "https://drupal.nypl.org/jsonapi/node/library?page%5Blimit%5D=50",
  BPL_BASE: "https://www.bklynlibrary.org",
  QPL_BASE: "https://www.queenslibrary.org",
  SITE: "https://nycfreeguide.com/libraries/",
  BATCH: 6, // pages fetched at once; small batches with a pause keep the load on the library sites light
};
const LIB_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/* ------------------------------------------------------------------ */
/* Pure functions (no Google services) - tested locally with Node.     */
/* ------------------------------------------------------------------ */

function libDecode_(s) {
  const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c", ndash: "\u2013", mdash: "\u2014", hellip: "\u2026", eacute: "\u00e9" };
  return String(s || "")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => (named[n.toLowerCase()] !== undefined ? named[n.toLowerCase()] : m));
}
const libText_ = (s) => libDecode_(String(s || "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

/** "10 am", "1:00 pm", "10:00 AM" -> "10:00", "13:00" */
function libTo24_(t) {
  const m = String(t).trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?$/i);
  if (!m) return null;
  let h = parseInt(m[1], 10) % 12;
  if (/p/i.test(m[3])) h += 12;
  return `${String(h).padStart(2, "0")}:${m[2] || "00"}`;
}

/** {Monday: [["10:00","18:00"]], ...} -> "Mon 10:00-18:00; ...; Sun Closed" (same as the site's data). */
function libHoursString_(week) {
  return LIB_DAYS.map((d) => `${d.slice(0, 3)} ${(week[d] || []).length ? week[d].map((r) => r.join("-")).join(", ") : "Closed"}`).join("; ");
}
const libAllClosed_ = (week) => LIB_DAYS.every((d) => !(week[d] || []).length);

function libFirstSentences_(s, n) {
  return String(s).replace(/\s+/g, " ").trim().split(/(?<=[.!])\s+/).slice(0, n || 2).join(" ").slice(0, 300);
}

/** NYPL JSON:API page -> branches. today = "YYYY-MM-DD". */
function parseNypl_(json, today) {
  return (json.data || []).map((x) => x.attributes).filter((a) => a.status).map((a) => {
    const week = {};
    ((a.location_hours || {}).regular_hours || []).forEach((r) => {
      week[r.day] = (r.hours_data || []).map((h) => [libTo24_(h.start), libTo24_(h.end)]);
    });
    let status = "open", note = "";
    const closedToday = [];
    const core = a.title.trim().replace(/\s+(Library|Center|Building)\b.*$/, "").toLowerCase();
    (a.closings || []).forEach((c) => {
      const start = String(c.closing_start).slice(0, 10), end = String(c.closing_end).slice(0, 10);
      const msg = libText_(c.message).split(/(?<=\.)\s+(?:Find|See|Please find|Please see|Holds|We apologize)/)[0];
      if (end < today) return;
      const low = msg.toLowerCase();
      if (low.indexOf(core) < 0 && low.indexOf("this location") < 0 && low.indexOf("all ") < 0) return;
      const closing = /\bclos(ed|ure|ing)\b|reopen/i.test(msg) && !/delayed opening|open(s|ing)? (late|at)/i.test(msg);
      if (closing && start <= today) { status = "closed"; note = msg; }
      else if (start <= today && today <= end) closedToday.push(msg);
    });
    if (status === "open" && libAllClosed_(week)) { status = "closed"; note = "No public hours posted."; }
    // Today's actual hours (holidays show here as Closed even though regular hours say open)
    const up = ((a.location_hours || {}).upcoming_hours || [])[0];
    if (status === "open" && up && /closed/i.test(up.hours) && (week[up.day] || []).length) closedToday.push("Closed today");
    return { id: `NYPL-${a.field_ts_slug}`, system: "NYPL", name: a.title.trim(), url: `https://www.nypl.org/locations/${a.field_ts_slug}`, hours: libHoursString_(week), status, note, closedToday: closedToday.join(" ") };
  });
}

/** BPL closings page -> { groups: {slug: "Under Renovation"|...}, holidays: [{date, name}], banner } */
function parseBplClosings_(html) {
  const groups = {};
  const re = /<h3>\s*([\s\S]*?)\s*<\/h3>\s*<ul>([\s\S]*?)<\/ul>/g;
  let m;
  while ((m = re.exec(html))) {
    const g = libText_(m[1]);
    (m[2].match(/href="\/locations\/([a-z0-9-]+)"/g) || []).forEach((h) => (groups[h.match(/locations\/([a-z0-9-]+)/)[1]] = g));
  }
  const holidays = [];
  const i = html.indexOf("Holiday Closings");
  if (i >= 0) {
    const side = html.slice(i, html.indexOf("</div>", i));
    const months = "January February March April May June July August September October November December".split(" ");
    const hre = /<strong>([\s\S]*?)<\/strong>([\s\S]*?)(?=<strong>|$)/g;
    let h;
    while ((h = hre.exec(side))) {
      const name = libText_(h[1]);
      (libText_(h[2]).match(/\w+day, \w+ \d{1,2}, \d{4}/g) || []).forEach((d) => {
        const p = d.match(/(\w+) (\d{1,2}), (\d{4})/);
        holidays.push({ date: `${p[3]}-${String(months.indexOf(p[1]) + 1).padStart(2, "0")}-${p[2].padStart(2, "0")}`, name });
      });
    }
  }
  const banner = (html.match(/id="sitewide-alert"[\s\S]*?<p>([\s\S]*?)<\/p>/) || [])[1];
  return { groups, holidays, banner: banner ? libText_(banner) : "" };
}

/** BPL branch page -> branch (status decided with the closings groups). */
function parseBplBranch_(html, slug, group) {
  const title = libText_((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1]).split("|")[0].trim();
  const week = {};
  const re = /<td><b>(\w+day)<\/b><\/td>\s*<td>([\s\S]*?)<\/td>/g;
  let m;
  while ((m = re.exec(html))) {
    const h = libText_(m[2]);
    week[m[1]] = !h || /closed/i.test(h) ? [] : h.split(",").map((p) => p.trim().split(/\s*[-\u2013]\s*/).map(libTo24_));
  }
  const closed = group === "Under Renovation" || libAllClosed_(week);
  return { id: `BPL-${slug}`, system: "BPL", name: title, url: `${LIB.BPL_BASE}/locations/${slug}`, hours: libHoursString_(week), status: closed ? "closed" : "open", note: closed ? group || "Closed" : group, closedToday: "" };
}

/** QPL branch page -> branch. */
function parseQplBranch_(html, slug) {
  let title = libText_((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1]).split("|")[0].trim();
  if (!/library|center$/i.test(title)) title += " Library";
  const week = {};
  const re = /item-label">(\w+day):\s*<\/td>\s*<td class="office-hours__item-slots">([\s\S]*?)<\/td>/g;
  let m;
  while ((m = re.exec(html))) {
    const s = libText_(m[2]);
    week[m[1]] = !s || /closed/i.test(s) ? [] : s.split(/,\s*/).map((p) => p.split("/").map(libTo24_));
  }
  let alert = "";
  const a = html.indexOf("block-branchalert");
  if (a >= 0) alert = libText_((html.slice(a).match(/<div class="modal-body">([\s\S]*?)<\/div>/) || [])[1]);
  if (!alert && libAllClosed_(week)) {
    const about = html.indexOf("About This Location");
    if (about > 0) alert = libText_(html.slice(about, about + 3000)).replace("About This Location", "");
  }
  const closed = libAllClosed_(week) || /temporarily closed|closed for|remain closed|closed until/i.test(alert);
  return { id: `QPL-${slug}`, system: "QPL", name: title, url: `${LIB.QPL_BASE}/about-us/locations/${slug}`, hours: libHoursString_(week), status: closed ? "closed" : "open", note: alert ? libFirstSentences_(alert, closed ? 2 : 1) : "", closedToday: "" };
}

function parseQplAlerts_(html) {
  let main = html.slice(Math.max(0, html.indexOf('role="main"')));
  main = main.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "");
  return libText_(main.slice(main.indexOf(">") + 1).split("Facebook Icon")[0]).slice(0, 500);
}

/**
 * A weekday where every open branch of a system shows "Closed" is a holiday week on that system's site
 * (QPL shows this week's hours, not regular hours). Those day changes are reported once, not per branch.
 */
function holidayDays_(branches) {
  const open = branches.filter((b) => b.status === "open");
  if (open.length < 5) return [];
  return LIB_DAYS.map((d) => d.slice(0, 3)).filter((d) => open.every((b) => /Closed/.test(dayOf_(b.hours, d))));
}
function dayOf_(hours, d) {
  const seg = String(hours).split("; ").find((s) => s.indexOf(d + " ") === 0);
  return seg ? seg.slice(4) : "";
}
function withoutDays_(hours, days) {
  return String(hours).split("; ").filter((s) => days.indexOf(s.slice(0, 3)) < 0).join("; ");
}

/** Compare yesterday's and today's branch lists. */
function diffLibraries_(before, after, holidayBySystem) {
  const b = {}, a = {};
  before.forEach((x) => (b[x.id] = x));
  after.forEach((x) => (a[x.id] = x));
  const out = { added: [], removed: [], closed: [], reopened: [], hours: [], notes: [] };
  after.forEach((x) => {
    const o = b[x.id];
    if (!o) { out.added.push(x); return; }
    if (o.status !== x.status) (x.status === "closed" ? out.closed : out.reopened).push({ before: o, after: x });
    else if (x.status === "closed" && o.note !== x.note) out.notes.push({ before: o, after: x });
    const skip = holidayBySystem[x.system] || [];
    if (x.status === "open" && o.status === "open" && withoutDays_(o.hours, skip) !== withoutDays_(x.hours, skip)) out.hours.push({ before: o, after: x });
  });
  before.forEach((x) => { if (!a[x.id]) out.removed.push(x); });
  return out;
}

/* ------------------------------------------------------------------ */
/* Google Apps Script glue.                                            */
/* ------------------------------------------------------------------ */

/** Run once: saves today's branches as the baseline and schedules the daily 8 AM library check. */
function librarySetup() {
  const r = fetchAllLibraries_();
  libWriteSnapshot_(r.branches);
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === "libraryDailyCheck").forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("libraryDailyCheck").timeBased().atHour(LIB.HOUR).nearMinute(5).everyDays(1).inTimezone(LIB.TIMEZONE).create();
  libLog_("setup", `Baseline: ${r.branches.length} branches. ${r.problems.join(" ")}`);
  libMail_("NYCFreeGuide: daily library check is on",
    libWrap_(`<p>Baseline saved: <b>${r.branches.length}</b> library branches (${libCounts_(r.branches)}).</p>${r.problems.length ? `<p style="color:#a8430c">${libEsc_(r.problems.join(" "))}</p>` : ""}<p>You'll get a library email every morning around ${LIB.HOUR} AM New York time, separate from the DCLA museum email.</p>${closedListHtml_(r.branches)}`));
}

/** The daily job (run by the trigger; you can also run it by hand to test). */
function libraryDailyCheck() {
  const today = Utilities.formatDate(new Date(), LIB.TIMEZONE, "yyyy-MM-dd");
  let r;
  try {
    r = fetchAllLibraries_();
  } catch (err) {
    libLog_("error", String(err));
    libMail_(`NYCFreeGuide libraries: couldn't check today (${today})`, libWrap_(`<p>${libEsc_(String(err))}</p><p>It will try again tomorrow.</p>`));
    return;
  }
  const prev = libReadSnapshot_();
  if (!prev) {
    libWriteSnapshot_(r.branches);
    libMail_(`NYCFreeGuide libraries: 0 changes today (${today})`, libWrap_(`<p>Saved today's ${r.branches.length} branches as the starting point. Changes will be reported from tomorrow.</p>`));
    return;
  }
  // A system whose fetch failed keeps yesterday's rows, so it doesn't show up as "all removed".
  const failed = r.failedSystems;
  const merged = r.branches.concat(prev.filter((p) => failed.indexOf(p.system) >= 0));
  const holidays = {};
  ["NYPL", "BPL", "QPL"].forEach((s) => (holidays[s] = holidayDays_(merged.filter((b) => b.system === s))));
  const d = diffLibraries_(prev, merged, holidays);
  const closedToday = merged.filter((b) => b.closedToday && b.status === "open");
  const changes = d.added.length + d.removed.length + d.closed.length + d.reopened.length + d.hours.length + d.notes.length;

  libWriteSnapshot_(merged);
  libLog_("check", `${changes} change(s): +${d.added.length} -${d.removed.length} closed ${d.closed.length} reopened ${d.reopened.length} hours ${d.hours.length} notes ${d.notes.length}. ${r.problems.join(" ")}`);

  const sys = { NYPL: "NYPL", BPL: "Brooklyn", QPL: "Queens" };
  const li = (x, extra) => `<li><a href="${libEsc_(x.url)}"><b>${libEsc_(x.name)}</b></a> (${sys[x.system]})${extra ? ` \u2014 ${libEsc_(extra)}` : ""}</li>`;
  let h = changes
    ? `<p><b>${changes} library change${changes === 1 ? "" : "s"} today.</b> The website isn't changed automatically: run <code>npm run libraries</code> and deploy to publish them.</p>`
    : `<p><b>0 library changes today.</b> All ${merged.length} branches match yesterday.</p>`;
  const sysNotes = [];
  if (r.qplAlert && /closed/i.test(r.qplAlert)) sysNotes.push(`<li><b>Queens Public Library:</b> ${libEsc_(r.qplAlert.slice(0, 260))}</li>`);
  if (r.bplBanner) sysNotes.push(`<li><b>Brooklyn Public Library:</b> ${libEsc_(r.bplBanner)}</li>`);
  const hol = r.bplHolidays.filter((x) => x.date === today);
  if (hol.length) sysNotes.push(`<li><b>Brooklyn Public Library</b> holiday today: ${libEsc_(hol[0].name)} (all branches closed)</li>`);
  Object.keys(holidays).forEach((s) => holidays[s].length && sysNotes.push(`<li><b>${sys[s]}</b>: every branch shows Closed on ${holidays[s].join(", ")} this week (holiday week). Not counted as hours changes.</li>`));
  if (sysNotes.length) h += `<h3 style="margin:18px 0 6px">System-wide notices</h3><ul>${sysNotes.join("")}</ul>`;
  if (d.closed.length) h += `<h3 style="margin:18px 0 6px">Newly closed (${d.closed.length})</h3><ul>${d.closed.map((c) => li(c.after, c.after.note)).join("")}</ul>`;
  if (d.reopened.length) h += `<h3 style="margin:18px 0 6px">Reopened (${d.reopened.length})</h3><ul>${d.reopened.map((c) => li(c.after, c.after.hours)).join("")}</ul>`;
  if (closedToday.length) h += `<h3 style="margin:18px 0 6px">Closed today only (${closedToday.length})</h3><ul>${closedToday.slice(0, 40).map((x) => li(x, x.closedToday)).join("")}${closedToday.length > 40 ? `<li>\u2026and ${closedToday.length - 40} more</li>` : ""}</ul>`;
  if (d.hours.length) h += `<h3 style="margin:18px 0 6px">Hours changed (${d.hours.length})</h3><ul>${d.hours.map((c) => li(c.after, `${c.before.hours} \u2192 ${c.after.hours}`)).join("")}</ul>`;
  if (d.notes.length) h += `<h3 style="margin:18px 0 6px">Closure notice changed (${d.notes.length})</h3><ul>${d.notes.map((c) => li(c.after, c.after.note)).join("")}</ul>`;
  if (d.added.length) h += `<h3 style="margin:18px 0 6px">New branches (${d.added.length})</h3><ul>${d.added.map((x) => li(x, x.status)).join("")}</ul>`;
  if (d.removed.length) h += `<h3 style="margin:18px 0 6px">No longer listed (${d.removed.length})</h3><ul>${d.removed.map((x) => li(x, "")).join("")}</ul>`;
  if (r.problems.length) h += `<p style="color:#a8430c"><b>Couldn't fully check:</b> ${libEsc_(r.problems.join(" "))} Yesterday's data was kept for those.</p>`;
  h += closedListHtml_(merged);
  libMail_(`NYCFreeGuide libraries: ${changes} change${changes === 1 ? "" : "s"} today (${today})`, libWrap_(h));
}

function closedListHtml_(branches) {
  const closed = branches.filter((b) => b.status === "closed").sort((x, y) => x.name.localeCompare(y.name));
  if (!closed.length) return "";
  const sys = { NYPL: "NYPL", BPL: "Brooklyn", QPL: "Queens" };
  return `<h3 style="margin:22px 0 6px;color:#555">Closed right now (${closed.length})</h3><ul style="color:#555">${closed.map((x) => `<li>${libEsc_(x.name)} (${sys[x.system]})${x.note ? ` \u2014 ${libEsc_(x.note.slice(0, 140))}` : ""}</li>`).join("")}</ul>`;
}

function libCounts_(branches) {
  const c = { NYPL: 0, BPL: 0, QPL: 0 };
  branches.forEach((b) => c[b.system]++);
  return `NYPL ${c.NYPL}, Brooklyn ${c.BPL}, Queens ${c.QPL}`;
}

/** Fetch everything. One system failing doesn't stop the others. */
function fetchAllLibraries_() {
  const today = Utilities.formatDate(new Date(), LIB.TIMEZONE, "yyyy-MM-dd");
  const out = { branches: [], problems: [], failedSystems: [], bplHolidays: [], bplBanner: "", qplAlert: "" };

  try {
    let url = LIB.NYPL_API, pages = 0;
    while (url && pages++ < 10) {
      const j = JSON.parse(libGet_(url));
      out.branches = out.branches.concat(parseNypl_(j, today));
      url = j.links && j.links.next && j.links.next.href;
    }
    if (out.branches.length < 60) throw new Error(`only ${out.branches.length} NYPL branches found`);
  } catch (e) { out.problems.push(`NYPL: ${e.message}.`); out.failedSystems.push("NYPL"); out.branches = []; }

  try {
    const closings = libGet_(`${LIB.BPL_BASE}/locations/closings`);
    const c = parseBplClosings_(closings);
    out.bplHolidays = c.holidays;
    out.bplBanner = c.banner;
    const listing = libGet_(`${LIB.BPL_BASE}/locations`);
    const slugs = uniq_((listing.match(/href="\/locations\/([a-z0-9-]+)"/g) || []).map((h) => h.slice(17, -1)))
      .filter((s) => !/learning-center|^closings$|^map$/.test(s));
    const pages = libGetMany_(slugs.map((s) => `${LIB.BPL_BASE}/locations/${s}`));
    const bpl = [];
    slugs.forEach((s, i) => { if (pages[i]) bpl.push(parseBplBranch_(pages[i], s, c.groups[s] || "")); });
    if (bpl.length < slugs.length * 0.8) throw new Error(`only ${bpl.length} of ${slugs.length} branch pages loaded`);
    out.branches = out.branches.concat(bpl);
  } catch (e) { out.problems.push(`Brooklyn: ${e.message}.`); out.failedSystems.push("BPL"); }

  try {
    out.qplAlert = parseQplAlerts_(libGet_(`${LIB.QPL_BASE}/special-alerts`));
    const listing = libGet_(`${LIB.QPL_BASE}/about-us/locations`);
    const slugs = uniq_((listing.match(/href="\/about-us\/locations\/([a-z0-9-]+)"/g) || []).map((h) => h.match(/locations\/([a-z0-9-]+)/)[1]));
    const pages = libGetMany_(slugs.map((s) => `${LIB.QPL_BASE}/about-us/locations/${s}`));
    const qpl = [];
    slugs.forEach((s, i) => { if (pages[i]) qpl.push(parseQplBranch_(pages[i], s)); });
    if (qpl.length < slugs.length * 0.8 || qpl.length < 50) throw new Error(`only ${qpl.length} of ${slugs.length} branch pages loaded (the site may be blocking automated requests)`);
    out.branches = out.branches.concat(qpl);
  } catch (e) { out.problems.push(`Queens: ${e.message}.`); out.failedSystems.push("QPL"); }

  if (out.failedSystems.length === 3) throw new Error(`No library site could be read. ${out.problems.join(" ")}`);
  return out;
}

const uniq_ = (a) => a.filter((v, i) => a.indexOf(v) === i);

function libGet_(url) {
  const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true });
  const body = res.getContentText();
  if (res.getResponseCode() !== 200 || /Request Rejected/.test(body.slice(0, 400))) throw new Error(`${url} \u2192 HTTP ${res.getResponseCode()}${/Request Rejected/.test(body.slice(0, 400)) ? " (rejected by firewall)" : ""}`);
  return body;
}

/** Fetch pages in small parallel batches. Returns bodies (null for failures). */
function libGetMany_(urls) {
  const out = [];
  for (let i = 0; i < urls.length; i += LIB.BATCH) {
    const batch = urls.slice(i, i + LIB.BATCH);
    const res = UrlFetchApp.fetchAll(batch.map((u) => ({ url: u, muteHttpExceptions: true, followRedirects: true })));
    res.forEach((r) => {
      const body = r.getContentText();
      out.push(r.getResponseCode() === 200 && !/Request Rejected/.test(body.slice(0, 400)) ? body : null);
    });
    Utilities.sleep(1000);
  }
  return out;
}

function libReadSnapshot_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(LIB.SNAPSHOT_SHEET);
  if (!sh || sh.getLastRow() < 2) return null;
  return sh.getDataRange().getValues().slice(1).map((r) => ({ id: String(r[0]), system: String(r[1]), name: String(r[2]), url: String(r[3]), status: String(r[4]), hours: String(r[5]), note: String(r[6]), closedToday: "" }));
}

function libWriteSnapshot_(branches) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(LIB.SNAPSHOT_SHEET) || ss.insertSheet(LIB.SNAPSHOT_SHEET);
  sh.clearContents();
  const rows = [["id", "system", "name", "url", "status", "hours", "note"]].concat(branches.map((b) => [b.id, b.system, b.name, b.url, b.status, b.hours, b.note]));
  sh.getRange(1, 1, rows.length, 7).setNumberFormat("@");
  sh.getRange(1, 1, rows.length, 7).setValues(rows);
  sh.hideSheet();
}

function libLog_(kind, msg) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(LIB.LOG_SHEET);
  if (!sh) { sh = ss.insertSheet(LIB.LOG_SHEET); sh.appendRow(["time", "type", "details"]); }
  sh.appendRow([Utilities.formatDate(new Date(), LIB.TIMEZONE, "yyyy-MM-dd HH:mm"), kind, msg]);
}

function libWrap_(h) {
  return `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:14px;color:#0f1117;line-height:1.5">${h}<p><a href="${LIB.SITE}">NYCFreeGuide libraries</a> \u00b7 <a href="https://www.nypl.org/locations">NYPL</a> \u00b7 <a href="${LIB.BPL_BASE}/locations/closings">BPL closings</a> \u00b7 <a href="${LIB.QPL_BASE}/special-alerts">QPL alerts</a></p></div>`;
}

function libMail_(subject, html) {
  const to = LIB.EMAIL_TO || Session.getEffectiveUser().getEmail();
  MailApp.sendEmail({ to, subject, htmlBody: html, name: "NYCFreeGuide bot" });
}

function libEsc_(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Node test hook (ignored by Apps Script).
if (typeof module !== "undefined") module.exports = { parseNypl_, parseBplClosings_, parseBplBranch_, parseQplBranch_, parseQplAlerts_, diffLibraries_, holidayDays_, libHoursString_ };
