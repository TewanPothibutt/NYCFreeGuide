/**
 * NYCFreeGuide - daily NYC DCLA list monitor (Google Apps Script, bound to the museums sheet).
 *
 * Every morning at ~8 AM New York time it:
 *   1. Reads https://www.nyc.gov/site/dcla/resources/free-and-suggested-admission.page
 *   2. Compares it with yesterday's copy (hidden tab "DCLA snapshot")
 *   3. Updates the museums sheet:
 *        - new "Always Free or Suggested" venue  -> new row, show_on_site = Review (never auto-published)
 *        - removed venue / changed label / link -> matching row highlighted yellow + note in review_reason
 *      It never changes show_on_site, admission_type or anything else visitors see.
 *   4. Emails a summary: "0 updates today" or "N updates today" with details.
 *   5. Logs each run in the "DCLA log" tab.
 *
 * Setup: paste this file into Extensions > Apps Script, then run `setup` once (see LAUNCH.md).
 */

const CONFIG = {
  DCLA_URL: "https://www.nyc.gov/site/dcla/resources/free-and-suggested-admission.page",
  // nyc.gov blocks requests labeled "Google-Apps-Script" (HTTP 403), and Google adds that label to every
  // Apps Script request. So if the direct fetch is refused, read the page through a free reader service.
  READER_URL: "https://r.jina.ai/",
  // Optional but recommended: a free Jina API key (https://jina.ai/reader) saved as the script property
  // JINA_API_KEY. Without it, the reader's limit is shared with every other Google script user (HTTP 429).
  RETRY_AFTER_HOURS: 2,
  EMAIL_TO: "", // empty = the Google account that owns the script
  TIMEZONE: "America/New_York",
  HOUR: 8,
  SNAPSHOT_SHEET: "DCLA snapshot",
  LOG_SHEET: "DCLA log",
  ALWAYS_SECTION: /always free|suggested/i,
  HIGHLIGHT: "#fff2a8",
};

/* ------------------------------------------------------------------ */
/* Pure functions (no Google services) - tested locally with Node.     */
/* ------------------------------------------------------------------ */

function decodeEntities_(s) {
  const named = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c", ndash: "\u2013", mdash: "\u2014", eacute: "\u00e9", aacute: "\u00e1", iacute: "\u00ed", oacute: "\u00f3", uacute: "\u00fa", ntilde: "\u00f1", hellip: "\u2026" };
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => (named[n.toLowerCase()] !== undefined ? named[n.toLowerCase()] : m));
}
const stripTags_ = (s) => decodeEntities_(String(s || "").replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();

/** Parse the DCLA page into { updated, entries: [{borough, section, name, label, url, note, key}] }. */
function parseDcla_(html) {
  const updatedMatch = html.match(/Last Updated:\s*([^<]+)/i);
  const start = html.indexOf('class="faq-v2"');
  const body = start >= 0 ? html.slice(start) : html;
  const re = /<div[^>]*class="faq-questions[^"]*"[^>]*>\s*<p>([\s\S]*?)<\/p>|<span style="text-decoration: underline;">\s*<strong>([\s\S]*?)<\/strong>\s*<\/span>|<li>([\s\S]*?)<\/li>/g;
  let borough = "", section = "", m;
  const entries = [];
  while ((m = re.exec(body))) {
    if (m[1] !== undefined) { borough = stripTags_(m[1]); continue; }
    if (m[2] !== undefined) { section = stripTags_(m[2]); continue; }
    const li = m[3];
    const a = li.match(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>([\s\S]*)/);
    if (!a) continue; // sub-bullets without a link are notes, not venues
    const text = stripTags_(a[2]);
    const parts = text.split(" | ");
    const name = parts[0].trim();
    const label = (parts[1] || "").trim();
    const note = stripTags_(a[3]);
    if (!name) continue;
    entries.push({ borough, section, name, label, url: a[1].trim(), note, key: "" });
  }
  // Key = borough + section + normalized name; disambiguate duplicates (DCLA lists some venues twice).
  const seen = {};
  entries.forEach((e) => {
    let k = `${e.borough}|${isAlways_(e) ? "always" : "days"}|${normName_(e.name)}`;
    seen[k] = (seen[k] || 0) + 1;
    if (seen[k] > 1) k += `#${seen[k]}`;
    e.key = k;
  });
  return { updated: updatedMatch ? stripTags_(updatedMatch[1]) : "", entries };
}

function normName_(s) {
  return String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/^the\s+/, "").replace(/[^a-z0-9]+/g, " ").trim();
}
function normUrl_(u) {
  return String(u || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/[#?].*$/, "").replace(/\/+$/, "");
}
const isVenue_ = (e) => isAlways_(e) && !/free access/i.test(e.borough);
const isAlways_ = (e) => CONFIG.ALWAYS_SECTION.test(e.section) && !/free hours|free days|hours or days|hours\/days/i.test(e.section);

/** Compare two parsed lists. Returns { added, removed, changed } (arrays of entries / {before, after, fields}). */
function diffDcla_(before, after) {
  const b = {}, a = {};
  before.forEach((e) => (b[e.key] = e));
  after.forEach((e) => (a[e.key] = e));
  const added = after.filter((e) => !b[e.key]);
  const removed = before.filter((e) => !a[e.key]);
  const changed = [];
  after.forEach((e) => {
    const o = b[e.key];
    if (!o) return;
    const fields = [];
    if (o.label !== e.label) fields.push(`label "${o.label}" \u2192 "${e.label}"`);
    if (normUrl_(o.url) !== normUrl_(e.url)) fields.push(`link ${o.url} \u2192 ${e.url}`);
    if (o.note !== e.note) fields.push(`note "${o.note || "(none)"}" \u2192 "${e.note || "(none)"}"`);
    if (o.section !== e.section) fields.push(`section "${o.section}" \u2192 "${e.section}"`);
    if (fields.length) changed.push({ before: o, after: e, fields });
  });
  // A venue that only moved borough/renamed slightly shows as removed+added with the same link: pair them as a change.
  for (let i = added.length - 1; i >= 0; i--) {
    const j = removed.findIndex((r) => normUrl_(r.url) && normUrl_(r.url) === normUrl_(added[i].url));
    if (j >= 0) {
      const o = removed[j], e = added[i];
      const fields = [];
      if (o.name !== e.name) fields.push(`name "${o.name}" \u2192 "${e.name}"`);
      if (o.borough !== e.borough) fields.push(`borough ${o.borough} \u2192 ${e.borough}`);
      if (o.label !== e.label) fields.push(`label "${o.label}" \u2192 "${e.label}"`);
      if (o.section !== e.section) fields.push(`section "${o.section}" \u2192 "${e.section}"`);
      changed.push({ before: o, after: e, fields });
      added.splice(i, 1);
      removed.splice(j, 1);
    }
  }
  return { added, removed, changed };
}

function slugify_(s) {
  return String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}
function admissionFromLabel_(label) {
  return /suggested|pay what|pay-what|donation/i.test(label) ? "Pay What You Wish" : "Always Free";
}
function whoFromNote_(note) {
  const m = String(note).match(/for ([A-Za-z .]+?) residents?/i);
  return m ? `${m[1].trim()} residents` : "Everyone";
}

/* ------------------------------------------------------------------ */
/* Google Apps Script glue.                                            */
/* ------------------------------------------------------------------ */

/** Run once: saves today's DCLA list as the baseline and schedules the daily 8 AM run. */
function setup() {
  const parsed = fetchDcla_();
  writeSnapshot_(parsed);
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === "dailyCheck").forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("dailyCheck").timeBased().atHour(CONFIG.HOUR).nearMinute(0).everyDays(1).inTimezone(CONFIG.TIMEZONE).create();
  log_("setup", `Baseline saved: ${parsed.entries.length} DCLA entries (${parsed.entries.filter(isVenue_).length} always free/suggested venues). Daily check scheduled for ${CONFIG.HOUR}:00 ${CONFIG.TIMEZONE}.`);
  sendMail_(
    "NYCFreeGuide: daily DCLA check is on",
    `<p>Baseline saved from the DCLA list (${escape_(parsed.updated || "date not shown")}): <b>${parsed.entries.length}</b> entries, <b>${parsed.entries.filter(isVenue_).length}</b> always free or suggested venues.</p><p>You'll get an email every morning around ${CONFIG.HOUR} AM New York time.</p>`,
  );
}

/** The daily job (run by the trigger; you can also run it by hand to test). */
function dailyCheck() {
  runCheck_(false);
}

/** One-off retry a couple of hours after a failed morning check (scheduled automatically). */
function retryCheck() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === "retryCheck").forEach((t) => ScriptApp.deleteTrigger(t));
  runCheck_(true);
}

function runCheck_(isRetry) {
  const today = Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd");
  let parsed;
  try {
    parsed = fetchDcla_();
  } catch (err) {
    log_("error", String(err) + (isRetry ? " (retry)" : ""));
    if (!isRetry) {
      // Try once more later today before bothering you.
      ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === "retryCheck").forEach((t) => ScriptApp.deleteTrigger(t));
      ScriptApp.newTrigger("retryCheck").timeBased().after(CONFIG.RETRY_AFTER_HOURS * 3600 * 1000).create();
      log_("retry", `Will try again in ${CONFIG.RETRY_AFTER_HOURS} hours.`);
      return;
    }
    const tip = PropertiesService.getScriptProperties().getProperty("JINA_API_KEY") ? "" :
      `<p>Tip: add a free reader API key so this stops happening (see "Daily DCLA check" in LAUNCH.md).</p>`;
    sendMail_(`NYCFreeGuide: couldn't check the DCLA list today (${today})`, `<p>${escape_(String(err))}</p><p>It tried this morning and again ${CONFIG.RETRY_AFTER_HOURS} hours later. Nothing in the sheet was changed. It will try again tomorrow.</p>${tip}`);
    return;
  }
  const prev = readSnapshot_();
  if (!prev) { // first run without setup
    writeSnapshot_(parsed);
    log_("baseline", `No snapshot found; saved ${parsed.entries.length} entries as the baseline.`);
    sendMail_(`NYCFreeGuide: 0 updates today (${today})`, `<p>Saved today's DCLA list as the starting point. Changes will be reported from tomorrow.</p>`);
    return;
  }
  // Guard against a redesigned or half-loaded page wiping the comparison.
  const prevAlways = prev.entries.filter(isAlways_).length, nowAlways = parsed.entries.filter(isAlways_).length;
  if (nowAlways < prevAlways * 0.6) {
    log_("error", `Only ${nowAlways} venues found (was ${prevAlways}). Page layout may have changed.`);
    sendMail_(`NYCFreeGuide: DCLA page looks different today (${today})`,
      `<p>Only <b>${nowAlways}</b> always-free venues were found, compared with <b>${prevAlways}</b> yesterday. The page layout may have changed, so nothing in the sheet was updated.</p><p><a href="${CONFIG.DCLA_URL}">Open the DCLA page</a></p>`);
    return;
  }

  const d = diffDcla_(prev.entries, parsed.entries);
  const sheetNotes = applyToSheet_(d, today, parsed.updated);
  const updatedChanged = prev.updated && parsed.updated && prev.updated !== parsed.updated;
  const total = d.added.length + d.removed.length + d.changed.length;

  writeSnapshot_(parsed);
  log_("check", `[via ${parsed.via}] ${total} update(s): +${d.added.length} / -${d.removed.length} / ~${d.changed.length}` + (updatedChanged ? ` | DCLA "Last Updated" ${prev.updated} \u2192 ${parsed.updated}` : ""));
  sendMail_(`NYCFreeGuide: ${total} update${total === 1 ? "" : "s"} today (${today})`, emailHtml_(d, sheetNotes, parsed, prev, total));
}

function fetchDcla_() {
  const key = PropertiesService.getScriptProperties().getProperty("JINA_API_KEY");
  const readerHeaders = { "X-Return-Format": "html" };
  if (key) readerHeaders.Authorization = "Bearer " + key;
  const tries = [
    { via: "nyc.gov", url: CONFIG.DCLA_URL, headers: {}, attempts: 1 },
    // The reader can be briefly busy (HTTP 429 / 5xx): wait and try again.
    { via: key ? "reader service (API key)" : "reader service", url: CONFIG.READER_URL + CONFIG.DCLA_URL, headers: readerHeaders, attempts: 3 },
  ];
  const problems = [];
  for (const t of tries) {
    for (let i = 0; i < t.attempts; i++) {
      if (i) Utilities.sleep(i * 30000); // 30s, then 60s
      const res = UrlFetchApp.fetch(t.url, { muteHttpExceptions: true, followRedirects: true, headers: t.headers });
      const code = res.getResponseCode();
      if (code === 200) {
        const parsed = parseDcla_(res.getContentText());
        if (parsed.entries.length && parsed.entries.every((e) => e.borough)) { parsed.via = t.via; return parsed; }
        problems.push(`${t.via}: page loaded but no venues could be read`);
        break;
      }
      problems.push(`${t.via}: HTTP ${code}`);
      if (code !== 429 && code < 500) break; // not worth retrying
    }
  }
  throw new Error(`Couldn't read the DCLA page (${problems.join("; ")}).`);
}

/** Find the museums tab: the one whose header row has show_on_site. */
function museumsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheets().find((s) => s.getLastColumn() > 0 && s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0].indexOf("show_on_site") >= 0);
  if (!sh) throw new Error('Could not find the museums tab (no "show_on_site" header).');
  return sh;
}

/** Writes changes into the museums tab. Returns notes per change for the email. */
function applyToSheet_(d, today, dclaUpdated) {
  const sh = museumsSheet_();
  const data = sh.getDataRange().getValues();
  const head = data[0];
  const col = (n) => head.indexOf(n);
  const rows = data.slice(1);
  const notes = { added: [], removed: [], changed: [] };

  const findRows = (e) => {
    const u = normUrl_(e.url), n = normName_(e.name);
    const hits = [];
    rows.forEach((r, i) => {
      if ((u && normUrl_(r[col("website")]) === u) || normName_(r[col("name")]) === n) hits.push(i + 2);
    });
    return hits;
  };
  const flag = (rowNum, msg) => {
    const c = col("review_reason") + 1;
    const cell = sh.getRange(rowNum, c);
    const prev = String(cell.getValue() || "");
    cell.setValue(`${prev ? prev + " | " : ""}DCLA ${today}: ${msg}`);
    sh.getRange(rowNum, 1, 1, head.length).setBackground(CONFIG.HIGHLIGHT);
  };

  // New venues -> Review rows (only for the always-free section; free-days venues are Phase 2).
  let nextId = rows.reduce((mx, r) => Math.max(mx, parseInt(String(r[col("id")]).replace(/\D/g, ""), 10) || 0), 0) + 1;
  const slugs = new Set(rows.map((r) => r[col("slug")]));
  d.added.forEach((e) => {
    if (!isAlways_(e)) { notes.added.push("Free-days venue (Phase 2) \u2014 not added to the sheet."); return; }
    if (findRows(e).length) { notes.added.push("Already in the sheet (matched by name or link) \u2014 not added again."); return; }
    let slug = slugify_(e.name), n = 2;
    while (slugs.has(slug)) slug = `${slugify_(e.name)}-${n++}`;
    slugs.add(slug);
    const r = head.map(() => "");
    const set = (k, v) => { if (col(k) >= 0) r[col(k)] = v; };
    set("id", "M" + String(nextId++).padStart(3, "0"));
    set("show_on_site", "Review");
    set("review_reason", `DCLA ${today}: new on the DCLA list \u2014 verify on the museum's site before setting Yes`);
    set("name", e.name); set("slug", slug); set("borough", e.borough);
    set("admission_type", admissionFromLabel_(e.label)); set("dcla_label", e.label);
    set("who_qualifies", whoFromNote_(e.note)); set("admission_note", e.note);
    set("website", e.url); set("featured", "No");
    set("source", `NYC DCLA, updated ${dclaUpdated || today}`);
    sh.appendRow(r);
    sh.getRange(sh.getLastRow(), 1, 1, head.length).setBackground(CONFIG.HIGHLIGHT);
    notes.added.push(`Added as row ${sh.getLastRow()} with show_on_site = Review.`);
  });

  d.removed.forEach((e) => {
    const hits = findRows(e);
    hits.forEach((rn) => flag(rn, "no longer on the DCLA list \u2014 check whether it is still free"));
    notes.removed.push(hits.length ? `Flagged row ${hits.join(", ")} (still on the site until you change show_on_site).` : "Not found in the sheet.");
  });

  d.changed.forEach((c) => {
    const hits = findRows(c.before).concat(findRows(c.after)).filter((v, i, arr) => arr.indexOf(v) === i);
    hits.forEach((rn) => {
      flag(rn, c.fields.join("; "));
      if (col("dcla_label") >= 0 && c.before.label !== c.after.label) sh.getRange(rn, col("dcla_label") + 1).setValue(c.after.label);
    });
    notes.changed.push(hits.length ? `Flagged row ${hits.join(", ")}.` : "Not found in the sheet.");
  });
  return notes;
}

function emailHtml_(d, notes, parsed, prev, total) {
  const sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  const li = (e, note) => `<li><b>${escape_(e.name)}</b> (${escape_(e.borough)}) \u2014 ${escape_(e.label || e.section)}${e.note ? ` <i>${escape_(e.note)}</i>` : ""}<br><a href="${escape_(e.url)}">${escape_(e.url)}</a><br><span style="color:#555">${escape_(note || "")}</span></li>`;
  let h = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:14px;color:#0f1117;line-height:1.5">`;
  if (!total) {
    h += `<p><b>0 updates today.</b> The DCLA list matches yesterday's (${parsed.entries.filter(isVenue_).length} always free or suggested venues).</p>`;
  } else {
    h += `<p><b>${total} update${total === 1 ? "" : "s"} today.</b> Changed rows in the sheet are highlighted yellow. Nothing visitors see was changed: verify on each museum's own site, then update the row and <code>last_verified</code>.</p>`;
    if (d.added.length) h += `<h3 style="margin:18px 0 6px">New on the list (${d.added.length})</h3><ul>${d.added.map((e, i) => li(e, notes.added[i])).join("")}</ul>`;
    if (d.removed.length) h += `<h3 style="margin:18px 0 6px">Removed from the list (${d.removed.length})</h3><ul>${d.removed.map((e, i) => li(e, notes.removed[i])).join("")}</ul>`;
    if (d.changed.length) h += `<h3 style="margin:18px 0 6px">Changed (${d.changed.length})</h3><ul>${d.changed.map((c, i) => `<li><b>${escape_(c.after.name)}</b> (${escape_(c.after.borough)}): ${escape_(c.fields.join("; "))}<br><span style="color:#555">${escape_(notes.changed[i])}</span></li>`).join("")}</ul>`;
  }
  if (prev.updated && parsed.updated && prev.updated !== parsed.updated) h += `<p>DCLA's "Last Updated" date changed: ${escape_(prev.updated)} \u2192 ${escape_(parsed.updated)}.</p>`;
  h += `<p><a href="${sheetUrl}">Open the sheet</a> \u00b7 <a href="${CONFIG.DCLA_URL}">Open the DCLA list</a></p></div>`;
  return h;
}

function readSnapshot_() {
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SNAPSHOT_SHEET);
  if (!sh || sh.getLastRow() < 2) return null;
  const v = sh.getDataRange().getValues();
  const raw = v[0][7];
  // Older snapshots may hold a date that Sheets auto-converted from text like "July 2026".
  const updated = raw instanceof Date ? Utilities.formatDate(raw, CONFIG.TIMEZONE, "MMMM yyyy") : String(raw || "");
  const entries = v.slice(1).map((r) => ({ key: String(r[0]), borough: String(r[1]), section: String(r[2]), name: String(r[3]), label: String(r[4]), url: String(r[5]), note: String(r[6]) }));
  return { updated, entries };
}

function writeSnapshot_(parsed) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(CONFIG.SNAPSHOT_SHEET) || ss.insertSheet(CONFIG.SNAPSHOT_SHEET);
  sh.clearContents();
  sh.getRange(1, 1, parsed.entries.length + 1, 8).setNumberFormat("@"); // plain text: keep "July 2026" as typed
  const rows = [["key", "borough", "section", "name", "label", "url", "note", parsed.updated]].concat(
    parsed.entries.map((e) => [e.key, e.borough, e.section, e.name, e.label, e.url, e.note, ""]),
  );
  sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sh.hideSheet();
}

function log_(kind, msg) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(CONFIG.LOG_SHEET);
  if (!sh) { sh = ss.insertSheet(CONFIG.LOG_SHEET); sh.appendRow(["time", "type", "details"]); }
  sh.appendRow([Utilities.formatDate(new Date(), CONFIG.TIMEZONE, "yyyy-MM-dd HH:mm"), kind, msg]);
}

function sendMail_(subject, html) {
  const to = CONFIG.EMAIL_TO || Session.getEffectiveUser().getEmail();
  MailApp.sendEmail({ to, subject, htmlBody: html, name: "NYCFreeGuide bot" });
}

function escape_(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

// Node test hook (ignored by Apps Script).
if (typeof module !== "undefined") module.exports = { parseDcla: parseDcla_, diffDcla: diffDcla_, normUrl_, normName_, isAlways_, whoFromNote_, admissionFromLabel_, slugify_ };
