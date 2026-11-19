# NYCFreeGuide.com — Phase 1 launch guide

Launch: **Saturday, October 10, 2026, 10:00 AM ET**. This file lists what's built, what the data check found, and the steps only Tewan can do.

## What's built

- **Home** (`/`): StreetEasy-style search. Filter bar on top, cards on the left (45%), a Leaflet + OpenStreetMap map on the right (55%). On phones, a floating **Map** button switches between list and map.
  - F1 search (borough, neighborhood or name), plus **plain-language search** such as "what's free today near me", "free this Friday night", "galleries open Saturday" or "pay what you wish this weekend". It runs in the browser with no AI service (`lib/query.ts`). Time searches skip museums without set hours and don't know about holiday closures. F2 filters (borough, admission type, category, **Open now**, who qualifies), F3 sort (Featured then A–Z, or Nearest to me).
  - F5 pins colored by admission type. Clicking a pin highlights its card and hovering a card highlights its pin. The list follows the map area (you can turn this off).
  - F10 newsletter box after card 6 and in the footer.
- **Museum pages** (`/museums/<slug>/`): photo with credit, full hours, admission details, who qualifies, map, subway, description, official link, directions, "last verified" date, **Report an error** link, schema.org `Museum` data, and nearby museums.
- **Borough pages** (`/free-museums/<borough>/`): headline, intro, counts, filtered list and map.
- **Saved** (`/saved/`): hearts are stored on the visitor's device.
- **About/disclaimer**, **Privacy policy**, **Report an error** form, `sitemap.xml`, `robots.txt`.
- Unique title and description on every page, e.g. "Queens Museum – Pay What You Wish | NYCFreeGuide".
- Minimal design: white and near-black, with subway yellow and orange only as accents (logo dot, pins, badge dots). The map uses grayscale tiles. Brand art: text logo, 5 line-icon category placeholders (`public/img/`), a 1200×630 share image (`public/og.png`) and a favicon. **No AI or made-up image is used for any real museum.**

## How the data works

The site shows rows where `show_on_site = Yes` **and** `last_verified` is filled in. That enforces the PRD rule that no museum goes live until it's verified.

- `data/museums.csv` has the same columns as the Google Sheet, now filled in (neighborhood, address, lat/long, subway, hours, description, photo, credit, last_verified).
- **Hours format** (drives "Open now"): `Wed-Sun 11:00-18:00; Mon Closed; Fri 11:00-14:00, 16:00-20:00`. Any other text, like "By appointment", is shown as-is and the Open now tag is hidden, as the PRD requires.
- The build reads the sheet from `SHEET_CSV_URL` when that's set; otherwise it uses `data/museums.csv`.

## Data check results (September 30, 2026)

**80 of 88 rows verified and live.** Each was checked on the museum's own website (address, admission, hours).

### Needs your decision (not live yet)

| id | Museum | Finding | Recommendation |
|---|---|---|---|
| M016 | Five Myles | Gallery has **closed**; its site describes it in the past tense | Set `show_on_site = No` |
| M077 | Swiss Institute | St. Marks Place space **closed**; reopens at 250 Bowery in spring 2027 | `No` until it reopens |
| M056 | Lenfest Center for the Arts | Duplicate: its public gallery is the Wallach Art Gallery (M081), already live | `No` |
| M073 | Schomburg Center | nypl.org shows a CAPTCHA to automated visitors, so hours weren't checked | Check hours by hand, fill `hours` + `last_verified` |
| M076 | NYPL Schwarzman Building | Same CAPTCHA issue | Same |
| M071 | Rose Museum at Carnegie Hall | carnegiehall.org puts automated visitors in a waiting room | Same |
| M096 | Art Lab (Snug Harbor) | No gallery hours on its website | Call or email, then fill in |
| M085 | Flushing Town Hall Gallery | Site says Cool Culture members get "free gallery admission", which suggests the gallery may charge | Confirm by phone (718-463-7700) before listing as Always Free |

### Corrected

- **M101 Voelker Orth Museum** is in **Flushing, Queens**, not Staten Island (a DCLA error). Borough changed to Queens.
- Admission notes now carry the fine print, e.g. Brooklyn Museum's pay-what-you-can is **at the Admissions Desk only**; MOCA requires **in-person proof of NYC residency**; Hispanic Society needs a **free timed ticket**.

### Heads-up for launch week

- **Closed for the season** (listed with seasonal hours; Open now hidden): Coney Island History Project (Memorial Day–Labor Day) and the LMCC Arts Center on Governors Island (mid-May–late September).
- **Reopening just before launch**: Bronx Museum (Oct 9), American Folk Art Museum (Oct 9), Wallach Art Gallery (Oct 2), The Drawing Center (benefit show Oct 7–11).
- The Skyscraper Museum's page still says free admission was "extended through December 2025" but lists admission as FREE. Worth a quick call.
- Ukrainian Institute opens only during exhibitions. Its current show ends Oct 6.

### The 9 "Review" rows (your call, per the PRD)

M007 Van Cortlandt House (free for Bronx residents only), M013 Brooklyn Central Library, M017 Green-Wood Cemetery, M023 9/11 Memorial, M041 The Hort greenhouse, M058 NYPL Library for the Performing Arts, M083 Alley Pond Environmental Center, M094 Socrates Sculpture Park, M097 Fort Wadsworth.
These aren't filled in yet. Tell me which should go live and I'll verify and add them.

### Photos

46 museums have Wikimedia Commons photos with the license credit shown on the image (`data/photos.json` keeps each file's source page). The other 34 use the branded category placeholder until your own photos replace them.

## Your steps (Tewan)

### 1. Update the Google Sheet (5 min)
1. In the sheet: **File → Import → Upload** `data/museums.csv` → **Replace current sheet**.
2. Make the decisions above (set `show_on_site`, fill `hours`/`last_verified` for the hand-checked rows).
3. **File → Share → Publish to web** → choose the sheet → **Comma-separated values (.csv)** → Publish. Copy the link.

### 2. Put the code on GitHub (10 min)
```bash
cd ~/Desktop/"Claude Code"/nycfreeguide
git init && git add . && git commit -m "NYCFreeGuide Phase 1"
```
Create an empty repo on github.com, then follow its "push an existing repository" commands.

### 3. Vercel (10 min)
1. vercel.com → **Add New → Project** → import the GitHub repo. The framework is detected as Next.js; leave the defaults.
2. **Environment Variables**:
   - `SHEET_CSV_URL` = the published CSV link from step 1
   - `NEXT_PUBLIC_SITE_URL` = `https://nycfreeguide.com`
   - `NEXT_PUBLIC_CONTACT_EMAIL` = your contact address
   - `NEXT_PUBLIC_BEEHIIV_FORM_ID` = from step 4
3. Deploy, then **Analytics → Enable** (Web Analytics).
4. **Settings → Git → Deploy Hooks** → create a hook named "daily" → copy the URL. In GitHub go to **Settings → Secrets → Actions** and add `VERCEL_DEPLOY_HOOK_URL`. The included workflow then rebuilds every morning.

### 4. Beehiiv (10 min)
Create the publication "Free in NYC this week" → **Grow → Subscribe Forms** → create a form → **Get embed code**. The ID is the part after `embeds.beehiiv.com/` in the iframe src. Put it in `NEXT_PUBLIC_BEEHIIV_FORM_ID` and redeploy.

### 5. Domain (10 min)
Vercel project → **Settings → Domains** → add `nycfreeguide.com` and `www.nycfreeguide.com`. Add the DNS records Vercel shows at your registrar (Cloudflare or Namecheap). For a free contact inbox, use **Cloudflare Email Routing** to forward `hello@` to your Gmail.

### 6. Review (Oct 8–9)
Open the Vercel preview link on your phone and a laptop and approve it.

### 7. Launch day (Oct 10, 10:00 AM ET)
1. Google Search Console → add `nycfreeguide.com` → **Sitemaps** → submit `https://nycfreeguide.com/sitemap.xml`.
2. Post on Instagram and TikTok.

## Running it locally
```bash
npm install
npm run build
npm run preview
```
Then open http://localhost:4173. After editing `scripts/enrich.py`, run `npm run data` to regenerate `data/museums.csv`.

## Daily DCLA check (email at ~8 AM)

`apps-script/dcla-monitor.gs` runs inside the Google Sheet every morning. It reads the [DCLA Free and Suggested Admission list](https://www.nyc.gov/site/dcla/resources/free-and-suggested-admission.page), compares it with the previous day's copy, updates the sheet and emails you "0 updates today" or "N updates today" with details.

What it does to the sheet:
- **New venue** in "Always Free or Suggested Admission": adds a row with `show_on_site = Review`, highlighted yellow. It never goes live until you verify it and set `Yes` + `last_verified`.
- **Venue removed, or its label/link changed**: highlights the matching row yellow and adds a dated note to `review_reason` (and updates `dcla_label`). It does **not** hide anything from the site; that's your call after checking.
- Venues that are free only on certain days (Phase 2) are reported in the email but not added.
- If the page can't be read or looks broken (far fewer venues than yesterday), nothing is changed and you get a warning email.
- Hidden tab **DCLA snapshot** keeps yesterday's copy; tab **DCLA log** records every run.
- nyc.gov refuses requests from Google Apps Script (HTTP 403), so the script falls back to reading the page through the free reader service r.jina.ai. If both fail, you get a "couldn't check" email and nothing changes. The log shows which route was used.

### Install (5 minutes, once)
1. Open the sheet → **Extensions → Apps Script**.
2. Delete the sample code, paste the whole contents of `apps-script/dcla-monitor.gs`, and click **Save**.
3. Click the gear (**Project Settings**) → set **Time zone** to `(GMT-04:00) New York`.
4. Back in the editor, choose the function **setup** in the toolbar and click **Run**. Google asks for permission (to edit the sheet, read the DCLA web page, send email as you and run on a schedule). Click **Review permissions → your account → Advanced → Go to project → Allow**. Google shows "unverified app" because it's your own script.
5. You'll get an email "NYCFreeGuide: daily DCLA check is on". From tomorrow you get a summary every morning. Google runs daily jobs within about 15 minutes of 8:00.

### Reader API key (recommended, free)
Without a key, the reader service's free limit is shared with every other Google script, so some mornings fail with HTTP 429.
1. Go to https://jina.ai/reader and copy the free API key shown on the page (sign in to keep it; no card needed).
2. In Apps Script: **Project Settings** (gear) → **Script Properties** → **Add script property** → name `JINA_API_KEY`, value = the key → **Save script properties**.

If a morning check still fails, the script tries again 2 hours later and only emails you if that also fails.

To test any time: choose **dailyCheck** and click **Run**. To stop it: **Triggers** (clock icon) → delete the `dailyCheck` trigger. To send to another address, set `EMAIL_TO` at the top of the script.

## Share links and analytics (added Oct 12)

Use these short links when sharing. Vercel's free analytics doesn't show UTM data, but each `/go/...` path appears as its own row in **Analytics → Pages**, so you can see which channel sent visitors. Each link forwards to the home page with UTM tags (`utm_source`, `utm_medium`, `utm_campaign=launch`) for paid analytics or other tools later.

| Where | Link |
|---|---|
| TikTok bio | https://nycfreeguide.com/go/tiktok |
| Instagram bio | https://nycfreeguide.com/go/instagram |
| Instagram story link sticker | https://nycfreeguide.com/go/ig-story |
| Facebook | https://nycfreeguide.com/go/facebook |
| Reddit | https://nycfreeguide.com/go/reddit |
| Newsletter | https://nycfreeguide.com/go/newsletter |
| QR codes / flyers | https://nycfreeguide.com/go/qr |

**Don't count your own visits:** open https://nycfreeguide.com/?notrack=1 once on each phone, laptop and browser you use (a message confirms it). `?notrack=0` turns counting back on. Private windows start fresh, so they are counted unless you open the `?notrack=1` link in them too.

## Phase 2: Public libraries (added Oct 12)

**What's new on the site**
- `/libraries/`: all 218 public library branches in NYC on one map and list (91 NYPL in Manhattan, the Bronx and Staten Island; 61 Brooklyn Public Library; 66 Queens Public Library). Filters: borough, library system, **Open now**, **Hide closed for renovation**, sort A–Z or nearest.
- `/libraries/<branch>/`: status banner (Open now / Closed today / Temporarily closed with the library's own notice and reopening date), weekly hours, upcoming closings, address, phone, subway lines, map, nearby open branches.
- `/free-libraries/<borough>/`: one page per borough.
- Header now has **Museums** and **Libraries**; the home page has a "New: all 218 public libraries" link; footer, sitemap, About and Report-an-error include libraries.
- Status is worked out in the visitor's browser in New York time, so "Closed today" for holidays and reopen dates switch over on their own between rebuilds.

**Where the data comes from** (`scripts/libraries.py` → `data/libraries.json`)
| System | Source | Notes |
|---|---|---|
| NYPL | `drupal.nypl.org/jsonapi/node/library` (the data behind nypl.org/locations) | nypl.org itself blocks scripts. Gives regular hours, this week's hours (holidays) and dated closings. |
| BPL | each `bklynlibrary.org/locations/<branch>` page + `/locations/closings` | Under Renovation / Temporary Closing lists and the published holiday dates through 2027. Learning centers (inside branches) are left out. |
| QPL | each `queenslibrary.org/about-us/locations/<branch>` page + `/special-alerts` | QPL shows **this week's** hours, so on a holiday week every branch shows that day as Closed. The script carries over that weekday's regular hours from the last good run; if there is none, the site says "Check branch page" for that day instead of a false "Closed". |

Coordinates: NYPL and QPL give them; Brooklyn addresses are geocoded with NYC GeoSearch (`data/library_geocode_cache.json`). Subway lines: BPL and QPL list them; for NYPL they're the lines at MTA stations within ~0.45 mi.

**Updating library data** now happens automatically every morning (see "Automatic daily updates" below). To refresh by hand, run the Mac job: `launchctl kickstart gui/$(id -u)/com.nycfreeguide.daily-refresh`.

### Daily library check (separate email at ~8 AM)

`apps-script/library-monitor.gs` runs in the same Apps Script project as the DCLA check, with its own trigger and its own email: "NYCFreeGuide libraries: N changes today". It reads all three systems, compares with yesterday (hidden tab **Library snapshot**, log in **Library log**) and reports:
- system-wide notices (e.g. "All QPL locations closed October 12", BPL's site banner, BPL holidays),
- branches newly closed or reopened, closure notices that changed, hours changes, new or removed branches,
- branches closed for today only (NYPL),
- and, at the bottom, every branch that's closed right now.
If one library site can't be read (for example Queens' firewall refusing Google's servers), the email says so and keeps yesterday's data for that system; the other two are still checked. It never changes the website itself; the automatic daily updates below do that.

**Install (3 minutes, once)**
1. Open the museums Google Sheet → **Extensions → Apps Script**.
2. Next to **Files** click **+ → Script**, name it `library-monitor`, delete the sample code, paste the whole contents of `apps-script/library-monitor.gs`, click **Save**.
3. Choose the function **librarySetup** in the toolbar and click **Run**. Google asks for permission again because the script now reads more websites: **Review permissions → your account → Advanced → Go to project → Allow**.
4. You'll get "NYCFreeGuide: daily library check is on" with today's closed branches. From tomorrow you get the library email every morning after the DCLA email.

To test any time: choose **libraryDailyCheck** → **Run**. To stop: **Triggers** (clock icon) → delete the `libraryDailyCheck` trigger.

## Automatic daily updates (updated Nov 10)

The code is on GitHub (private): https://github.com/TewanPothibutt/NYCFreeGuide. Vercel is connected to it, so **every change uploaded to GitHub publishes the site in about a minute**. Two jobs keep the data fresh:

| When | Where | What |
|---|---|---|
| 8:00 AM | Your Mac (`scripts/daily_refresh.sh`, launchd job `com.nycfreeguide.daily-refresh`) | All libraries, **including Brooklyn**. bklynlibrary.org blocks data-center servers but works from home internet. Runs when the Mac wakes if it was asleep at 8:00; skipped if the Mac is off. |
| 8:00 AM | GitHub (`.github/workflows/refresh-libraries.yml`) | NYPL and Queens libraries, plus **Shape Up NYC classes for the next 14 days** from NYC Parks' official feed on NYC Open Data ([w3wp-dpdi](https://data.cityofnewyork.us/d/w3wp-dpdi), `scripts/shapeup.py`), even when the Mac is off. Brooklyn keeps the Mac's last good data. Run it by hand: GitHub → Actions → Daily refresh (libraries + Shape Up NYC) → Run workflow. |

Shape Up notes: the feed has no street address or accessibility flag, so those come from `data/shapeup_venues.json` (known venues keyed by the feed's coordinates, kept up to date by the script). A brand-new venue shows without an address until you add one there; the GitHub run log lists any. Optional: a free NYC Open Data app token saved as the GitHub secret `NYC_OPEN_DATA_APP_TOKEN` raises the rate limit (not needed for one request a day). Before Nov 10, Shape Up was scraped from nycgovparks.org on the Mac (about 5 months ahead); backup tag `backup-2026-11-10-before-shapeup-opendata`.

Each job uploads only data files, and only when something changed. If a site can't be read, that part keeps its last good data. The Mac job works in its own copy of the project, `~/nycfreeguide-bot`, so edits in the Desktop folder are never touched or published. Problems show up as a Mac notification.

Mac job:
- Log: `~/Library/Logs/nycfreeguide-refresh.log`
- Run it now: `launchctl kickstart gui/$(id -u)/com.nycfreeguide.daily-refresh`
- Turn off: `launchctl bootout gui/$(id -u)/com.nycfreeguide.daily-refresh` (to stop it for good, also delete `~/Library/LaunchAgents/com.nycfreeguide.daily-refresh.plist`)
- Turn back on: `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.nycfreeguide.daily-refresh.plist`
- It no longer reads the Desktop folder, so `/bin/bash` doesn't need Full Disk Access anymore (System Settings → Privacy & Security → Full Disk Access). Removing it is safer.
- GitHub sign-in for the Mac is stored in `~/Library/Application Support/gh` (this Mac's `~/.config` folder belongs to root).

### Daily "auto refresh" email (~9 AM)

`apps-script/refresh-report.gs` emails you every morning: "NYCFreeGuide auto refresh: ✓ all good" or "⚠ N problems". It reads the site's public status file, https://nycfreeguide.com/refresh-status.json, which is rebuilt at every publish from what the two jobs recorded. It shows:
- when NYPL, Brooklyn and Queens libraries were last read and by which job, when the Mac job last ran, the Shape Up class count and when GitHub last updated it, and when the site was last published (anything older than 26 hours is flagged ⚠, e.g. "the Mac was off all day")
- library changes in the last day (closed, reopened, hours changes, new or removed branches), with links
- the libraries closed right now
It replaces the library check email (`library-monitor.gs`), which read the library sites from Google's servers; Brooklyn blocks those.

**Install (3 minutes, once):** open the museums Google Sheet → **Extensions → Apps Script** → next to **Files** click **+ → Script**, name it `refresh-report`, paste the whole contents of `apps-script/refresh-report.gs`, **Save**. Choose **refreshReportSetup** → **Run** → allow the permissions. You get today's report right away, then one every morning. (If you had installed `library-monitor`, setup also turns off its daily trigger; you can delete that file.)
To test any time: run **refreshReport**. To stop: **Triggers** (clock icon) → delete the `refreshReport` trigger.

Publishing your own edits now: upload them to GitHub (`git push`), not `vercel deploy`. Deploying straight from the Mac would skip GitHub's latest data.

## Library overrides and outage notices (added Nov 10)

`data/library_overrides.json` is hand-edited and never touched by the daily refresh:
- `holidays`: extra system-wide closed days (e.g. Queens, Nov 11 Veterans Day, added while queenslibrary.org was down). Each shows as "Closed today" on every branch of that system.
- `notices`: a banner on that system's pages (all-libraries page, borough page, each branch page). It shows **only while the daily refresh can't read that system's website**, so it disappears by itself once the site is back. `{lastChecked}` becomes the date of the last good read. Delete the entry when it's no longer needed.

Nov 10: Queens Public Library's website went down after a ransomware attack (queenslibrary.org redirects to connect.queenslibrary.org). The refresh keeps Queens' last good data (Oct 28) until the site returns. Backup tag `backup-2026-11-10-before-queens-outage`.

## Weekly newsletter: Kit (updated Nov 10)

Beehiiv's signup now offers only a paid plan or a 14-day trial, so the newsletter uses **Kit's free plan** (kit.com, account "NYC Free Guide", up to 10,000 subscribers; no automations). The signup box (homepage list after card 6, and the footer) is our own form in `components/Newsletter.tsx` that posts to Kit form **10173687** (`KIT_FORM_ID` in `lib/site.ts`). Kit uses double opt-in: subscribers must click the confirmation email. Subscribers appear in Kit → Subscribers. To send an issue: Kit → Broadcasts → New broadcast. (The Beehiiv steps above are obsolete.) Backup tag `backup-2026-11-10-before-kit-newsletter`.

## Weekly "Free this weekend" email (added Nov 11)

- `/this-weekend/`: public page (in the sitemap and footer) with free museums open Fri-Sun, late nights, Shape Up classes and library closures. Built from `lib/weekend.ts`; the daily refresh republishes it, so it rolls to the next weekend on its own (Mon-Thu shows the coming weekend).
- `/this-weekend/email/` (file `app/this-weekend/email.html/route.ts`; Vercel hides .html URLs, so use the address with the slash): the same as a compact email (10 rotating museum highlights, mixed boroughs; example classes; library notes). Links carry `utm_source=newsletter&utm_medium=email&utm_campaign=weekend-YYYY-MM-DD`.
- `apps-script/weekly-digest.gs`: every Thursday ~10 AM it emails you that page as "Ready to send: ...". Paste into the same Apps Script project, run `digestSetup` once. Then each Thursday: open the email-in-browser link, Cmd+A, Cmd+C, Kit -> Broadcasts -> New -> paste subject + body -> Preview -> Send. Nothing goes to subscribers until you click Send in Kit.
- `/subscribed/`: thank-you page. In Kit, set the form's "after confirming" redirect to https://nycfreeguide.com/subscribed/.
Backup tag `backup-2026-11-11-before-weekend-digest`.

## Map tiles (Nov 17)

All maps take their base tiles from one place: `lib/map-tiles.ts` (`TILE_URL`, `TILE_OPTIONS`). Today that's OpenStreetMap's volunteer servers (`tile.openstreetmap.org`, fine for light traffic). Before heavy traffic or commercial use, switch to self-hosted Protomaps (ideally together with a move to Cloudflare) or a paid provider by editing only that file. Backup tag `backup-2026-11-17-before-map-tiles`.

## Listing pills, Share, Remind me, link previews, events (Nov 18)

- **Info pills** (No Ticket Needed · NY ID Required · Timed Entry · Library Card Pass) show on museum cards and pages. They come from a new **`pills`** column in `data/museums.csv` (add the same column to the Google Sheet): e.g. `Timed Entry; NY ID Required`, or `none` for no pills. **When the cell is blank, pills are worked out from who qualifies and the admission note** (`lib/pills.ts`), so new listings get them automatically. Today 64 of 80 museums get pills that way; the other 16 (mostly suggested-donation places) need the column filled by hand. Open library branches show "No Ticket Needed".
- **Share** on every museum, library and class card and on museum/library pages: the phone share sheet on phones, copy link on computers.
- **Remind me (.ics) + Google Calendar** on every Shape Up NYC class: time, address, the class description, the NYC Parks link and a link back to the site (no subway directions). Museums have no dated free windows in the data yet, so they don't have it.
- **Link previews:** every museum and library page has its own 1200×630 preview image, made at build time at `/og/museums/<slug>.png` and `/og/libraries/<slug>.png` (`app/og/*/[file]/route.tsx`, design in `lib/og.tsx`).
- **Analytics events** (`lib/analytics.ts`): `share`, `calendar_add` (ics or google), `flag` (Report-an-error form sent), `route_view` (reserved for the walking routes). They show in Vercel → Analytics → **Events**. Vercel only records custom events on the **Pro** plan; on Hobby the calls are harmless but not recorded.
