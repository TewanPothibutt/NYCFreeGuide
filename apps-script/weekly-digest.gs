/**
 * NYCFreeGuide - Thursday "ready to send" newsletter email (Google Apps Script, same project as the other scripts).
 *
 * Every Thursday at ~10 AM New York time it reads https://nycfreeguide.com/this-weekend/email.html (built by the
 * site every day) and emails it to you with a suggested subject line. You then paste it into a Kit broadcast:
 *   Kit -> Broadcasts -> New broadcast -> paste the subject -> paste the body -> Preview -> Send (or schedule).
 * Easiest way to copy: open the "Open the email in your browser" link at the top, press Cmd+A, Cmd+C, then paste in Kit.
 *
 * It only reads the public site; it doesn't need any passwords or keys, and it never sends anything to subscribers.
 *
 * Setup (once): paste this file into the Apps Script project, save, choose digestSetup in the function menu, click Run.
 * That schedules the Thursday email and sends this week's right away so you can see it.
 */

const DG = {
  URL: "https://nycfreeguide.com/this-weekend/email.html",
  PAGE: "https://nycfreeguide.com/this-weekend/",
  EMAIL_TO: "", // empty = the Google account that owns the script
  TIMEZONE: "America/New_York",
  WEEKDAY: ScriptApp.WeekDay.THURSDAY,
  HOUR: 10,
};

/** Run once: schedules the Thursday email and sends this week's right away. */
function digestSetup() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === "weeklyDigest").forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("weeklyDigest").timeBased().onWeekDay(DG.WEEKDAY).atHour(DG.HOUR).nearMinute(0).inTimezone(DG.TIMEZONE).create();
  weeklyDigest();
}

/** The Thursday job (run by the trigger; you can also run it by hand). */
function weeklyDigest() {
  const to = DG.EMAIL_TO || Session.getEffectiveUser().getEmail();
  let body = "";
  for (let i = 0; i < 3 && !body; i++) {
    try {
      const res = UrlFetchApp.fetch(DG.URL + "?t=" + Date.now(), { muteHttpExceptions: true, followRedirects: true });
      if (res.getResponseCode() === 200) body = res.getContentText("UTF-8");
    } catch (e) { /* retry below */ }
    if (!body) Utilities.sleep(30000);
  }
  if (!body) {
    MailApp.sendEmail({ to, name: "NYCFreeGuide bot", subject: "Newsletter: couldn't build this week's email",
      htmlBody: "<p>The site's weekly email page (" + DG.URL + ") couldn't be read this morning. Try running weeklyDigest again later, or open the page yourself.</p>" });
    return;
  }
  const title = (body.match(/<title>([^<]*)<\/title>/) || [, "Free in NYC this weekend"])[1];
  const range = (title.match(/\(([^)]*)\)/) || [, ""])[1];
  const subject = "Free in NYC this weekend" + (range ? " (" + range + ")" : "");
  const inner = (body.match(/<body[^>]*>([\s\S]*)<\/body>/i) || [, body])[1];
  const howTo =
    '<div style="font-family:Arial,sans-serif;background:#eef2ff;border-radius:10px;padding:14px 16px;margin:0 0 20px;font-size:14px;line-height:1.5">' +
    "<b>Ready to send to your subscribers.</b> Nothing has been sent to them yet.<br>" +
    "1. Read it over below (fix anything in the Google Sheet or tell Claude).<br>" +
    '2. Open <a href="' + DG.URL + '">the email in your browser</a>, press Cmd+A then Cmd+C.<br>' +
    "3. In Kit: Broadcasts &rarr; New broadcast &rarr; paste this subject: <b>" + subject + "</b> &rarr; paste the body &rarr; Preview &rarr; Send.<br>" +
    '<span style="color:#6b7280">Web version for sharing: <a href="' + DG.PAGE + '">' + DG.PAGE + "</a></span></div>";
  MailApp.sendEmail({ to, name: "NYCFreeGuide bot", subject: "Ready to send: " + subject, htmlBody: howTo + inner });
}
