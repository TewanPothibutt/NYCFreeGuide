"""Phase 2: every public library branch in NYC -> data/libraries.json.

Sources (each library system's own website):
  NYPL (Manhattan, Bronx, Staten Island): drupal.nypl.org JSON:API, the same data nypl.org/locations uses
      (hours, address, coordinates, closings). www.nypl.org itself blocks scripts.
  BPL (Brooklyn): bklynlibrary.org/locations/<branch> pages + bklynlibrary.org/locations/closings
  QPL (Queens): queenslibrary.org/about-us/locations/<branch> pages + queenslibrary.org/special-alerts
Extras: NYC GeoSearch (geocoding + neighborhood names), MTA subway stations (data.ny.gov) for lines nearby.

Run:  python3 scripts/libraries.py           (about 3-4 minutes; pages are fetched politely, one per second)
Raw pages are cached in .verify/libraries/ for the run date only.
"""
import datetime as dt
import html
import json
import math
import os
import re
import sys
import time
import urllib.parse
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "libraries.json")
CACHE = os.path.join(ROOT, ".verify", "libraries")
GEO_CACHE = os.path.join(ROOT, "data", "library_geocode_cache.json")
TODAY = dt.date.today()
UA = "NYCFreeGuide/1.0 (+https://nycfreeguide.com; library hours check)"
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
SHORT = {d: d[:3] for d in DAYS}

os.makedirs(CACHE, exist_ok=True)


def fetch(url, cache_name=None, delay=1.0):
    path = os.path.join(CACHE, f"{TODAY}-{cache_name}") if cache_name else None
    if path and os.path.exists(path):
        return open(path, encoding="utf-8").read()
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html,application/json"})
            body = urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace")
            if "Request Rejected" in body[:400]:
                raise RuntimeError("rejected by site firewall")
            time.sleep(delay)
            if path:
                open(path, "w", encoding="utf-8").write(body)
            return body
        except Exception as e:  # noqa: BLE001
            print(f"  retry {attempt + 1} {url}: {e}", file=sys.stderr)
            time.sleep(5 * (attempt + 1))
    raise RuntimeError(f"Could not fetch {url}")


def text(s):
    s = re.sub(r"<br\s*/?>", "\n", s or "")
    s = re.sub(r"<[^>]+>", " ", s)
    return re.sub(r"[ \t\r\f\v]+", " ", html.unescape(s)).replace("\xa0", " ").strip()


def slugify(s):
    s = s.lower().replace("&", "and").replace("'", "").replace("’", "")
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def to24(t):
    """'10 am', '1:00 pm', '10:00 AM' -> '10:00', '13:00'."""
    m = re.match(r"^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\.?\s*$", t, re.I)
    if not m:
        raise ValueError(f"bad time {t!r}")
    h, mm, ap = int(m.group(1)), int(m.group(2) or 0), m.group(3).lower()
    if h == 12:
        h = 0
    if ap == "p":
        h += 12
    return f"{h:02d}:{mm:02d}"


def hours_string(week):
    """week: {day: [(start, end), ...]} -> 'Mon 10:00-18:00; Tue 13:00-20:00; Sun Closed' (lib/hours.ts format)."""
    parts = []
    for d in DAYS:
        r = week.get(d) or []
        parts.append(f"{SHORT[d]} " + (", ".join(f"{a}-{b}" for a, b in r) if r else "Closed"))
    return "; ".join(parts)


def all_closed(week):
    return not any(week.get(d) for d in DAYS)


# ---------------------------------------------------------------- geography helpers
geo_cache = json.load(open(GEO_CACHE)) if os.path.exists(GEO_CACHE) else {}


def geosearch(path, params):
    key = path + "?" + urllib.parse.urlencode(params)
    if key not in geo_cache:
        url = "https://geosearch.planninglabs.nyc/v2/" + key
        geo_cache[key] = json.loads(fetch(url, delay=0.2)).get("features", [])
        json.dump(geo_cache, open(GEO_CACHE, "w"), indent=0, sort_keys=True)
    return geo_cache[key]


def geocode(address):
    f = geosearch("search", {"text": address, "size": 1})
    if not f:
        return None
    lng, lat = f[0]["geometry"]["coordinates"]
    return round(lat, 6), round(lng, 6)


def neighborhood(lat, lng):
    f = geosearch("reverse", {"point.lat": round(lat, 5), "point.lon": round(lng, 5), "size": 1})
    return (f[0]["properties"].get("neighbourhood") or "") if f else ""


stations = []


def load_stations():
    rows = json.loads(fetch("https://data.ny.gov/resource/39hk-dx4f.json?$limit=1000", f"mta-stations.json", 0))
    for r in rows:
        stations.append((float(r["gtfs_latitude"]), float(r["gtfs_longitude"]), r["daytime_routes"].split()))


def miles(a, b):
    r = math.pi / 180
    h = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 7918 * math.asin(math.sqrt(h))


LINE_ORDER = "1234567ACEBDFMGJZLNQRWS"


def lines_near(lat, lng, radius=0.45):
    """Subway lines at stations within ~a 9-minute walk."""
    near = sorted((miles((lat, lng), (s[0], s[1])), s[2]) for s in stations)
    out = []
    for d, routes in near:
        if d > radius:
            break
        for l in routes:
            if l not in out and l in LINE_ORDER:
                out.append(l)
    return sorted(out, key=LINE_ORDER.index)


# ---------------------------------------------------------------- NYPL
NYPL_TYPES = {"research": "Research library", "hub": "Central library", "neighborhood": "Branch library"}
LOCALITY = {"New York": "Manhattan", "Bronx": "Bronx", "Staten Island": "Staten Island"}


def nypl():
    url = "https://drupal.nypl.org/jsonapi/node/library?page%5Blimit%5D=50&include=field_erm_library_amenities.field_ers_amenity"
    rows, n = [], 0
    while url:
        d = json.loads(fetch(url, f"nypl-amen-{n}.json"))
        inc = {(x["type"], x["id"]): x for x in d.get("included", [])}
        for x in d["data"]:
            names = []
            for ref in x["relationships"]["field_erm_library_amenities"]["data"] or []:
                para = inc.get((ref["type"], ref["id"]))
                term = ((para or {}).get("relationships", {}).get("field_ers_amenity", {}) or {}).get("data")
                t = inc.get((term["type"], term["id"])) if term else None
                if t:
                    names.append(t["attributes"]["name"])
            x["attributes"]["_amenities"] = names
        rows += [x["attributes"] for x in d["data"]]
        url = d.get("links", {}).get("next", {}).get("href")
        n += 1
    out = []
    for a in rows:
        if not a.get("status"):
            continue
        addr = a["field_as_address"] or {}
        week = {}
        for r in (a.get("location_hours") or {}).get("regular_hours") or []:
            week[r["day"]] = [(to24(h["start"]), to24(h["end"])) for h in r.get("hours_data", [])]
        # Date-specific changes this week (e.g. holidays) that differ from regular hours.
        closures, notices = [], []
        for u in (a.get("location_hours") or {}).get("upcoming_hours") or []:
            reg = week.get(u["day"]) or []
            if u.get("hours", "").lower() == "closed" and reg:
                m, dday = map(int, u["date"].split("/"))
                y = TODAY.year + (1 if m < TODAY.month - 6 else 0)
                iso = dt.date(y, m, dday).isoformat()
                closures.append({"start": iso, "end": iso, "note": "Holiday or special closing"})
        closures = merge_days(closures)
        status, status_note, closed_until = "open", "", ""
        core = re.sub(r"\s+(Library|Center|Building)\b.*$", "", a["title"].strip()).lower()
        for c in a.get("closings") or []:
            start, end = c["closing_start"][:10], c["closing_end"][:10]
            note = text(c.get("message"))
            note = re.split(r"(?<=\.)\s+(?:Find|See|Please find|Please see|Holds|We apologize)", note)[0].strip()
            if end < TODAY.isoformat():
                continue
            if core not in note.lower() and "this location" not in note.lower() and "all " not in note.lower():
                continue  # NYPL sometimes attaches one branch's notice to others
            closing = re.search(r"\bclos(ed|ure|ing)\b|reopen", note, re.I) and not re.search(r"delayed opening|open(s|ing)? (late|at)", note, re.I)
            if closing and (c.get("extended_closing") or start <= TODAY.isoformat()) and start <= TODAY.isoformat():
                status, status_note = "closed", note
                if re.search(r"reopen", note, re.I):
                    closed_until = end
            elif closing:
                closures.append({"start": start, "end": end, "note": note})
            else:
                notices.append({"start": start, "end": end, "note": note})
        if all_closed(week) and status == "open":
            status, status_note = "closed", "No public hours are posted right now."
        if status == "closed":
            closures = [x for x in closures if not x["note"].startswith("Holiday or special")]
        meta = next((m["attributes"]["content"] for m in a.get("metatag") or [] if m["attributes"].get("name") == "description"), "")
        description = first_sentences(re.sub(r"^Photo (by|credit:?)\s+\S+\s+\S+\s+", "", text(meta)), 2)
        geo = a.get("field_geos_coordinates") or {}
        borough = LOCALITY.get(addr.get("locality"), addr.get("locality"))
        address = f"{addr.get('address_line1', '').strip()}, {addr.get('locality')}, NY {addr.get('postal_code')}"
        out.append(dict(
            system="NYPL", sourceSlug=a["field_ts_slug"], name=a["title"].strip(), borough=borough,
            address=address, crossStreet=(a.get("field_ts_cross_street") or "").strip(),
            lat=geo.get("lat"), lng=geo.get("lng"), phone=(a.get("field_tels_phone") or "").replace("(", "").replace(")-", "-").replace(")", ""),
            website=f"https://www.nypl.org/locations/{a['field_ts_slug']}", type=NYPL_TYPES.get(a.get("field_ts_library_type"), "Branch library"),
            accessibility={"full": "Fully accessible", "partial": "Partially accessible", "none": "Not accessible"}.get(a.get("field_lts_wheelchair_access") or "", ""),
            hours=hours_string(week), status=status, statusNote=status_note, closedUntil=closed_until, closures=closures, notices=notices, subwayLines=None,
            description=description, amenities=nice_amenities(a["_amenities"]),
        ))
    return out


# ---------------------------------------------------------------- BPL
BPL_SKIP = re.compile(r"learning-center|^closings$|^map$")


def bpl():
    listing = fetch("https://www.bklynlibrary.org/locations", "bpl-locations.html")
    slugs = sorted(set(re.findall(r'href="/locations/([a-z0-9-]+)"', listing)) - {"closings"})
    slugs = [s for s in slugs if not BPL_SKIP.search(s)]
    closings = fetch("https://www.bklynlibrary.org/locations/closings", "bpl-closings.html")
    groups = {}
    for m in re.finditer(r"<h3>\s*(.*?)\s*</h3>\s*<ul>(.*?)</ul>", closings, re.S):
        for s in re.findall(r'href="/locations/([a-z0-9-]+)"', m.group(2)):
            groups[s] = text(m.group(1))
    out = []
    for s in slugs:
        page = fetch(f"https://www.bklynlibrary.org/locations/{s}", f"bpl-{s}.html")
        title = text(re.search(r"<title>(.*?)</title>", page, re.S).group(1)).split("|")[0].strip()
        week = {}
        for d, h in re.findall(r"<td><b>(\w+day)</b></td>\s*<td>(.*?)</td>", page, re.S):
            h = text(h)
            week[d] = [] if not h or "closed" in h.lower() else [tuple(to24(x) for x in re.split(r"\s*[-–]\s*", p.strip())) for p in h.split(",")]
        street = [text(x) for x in re.findall(r'<div class="thoroughfare">(.*?)</div>', page, re.S) if text(x)]
        zip_ = re.search(r'class="postal-code">(\d{5})', page)
        if not street:
            print(f"  BPL {s}: no address on page, skipped", file=sys.stderr)
            continue
        # "7223 Ridge Blvd. at 73rd St." -> street + cross street (the geocoder needs the plain street address)
        street0, _, cross = street[0].partition(" at ")
        address = f"{street0.strip()}, Brooklyn, NY {zip_.group(1) if zip_ else ''}".strip()
        lines = [text(x).upper() for x in re.findall(r'class="subway-line[^"]*"[^>]*>(.*?)</span>', page)]
        phone = re.search(r'itemprop="telephone">(.*?)</p>', page, re.S)
        access = re.search(r'class="handicap">(.*?)</p>', page, re.S)
        # The branch's own notice, if the page has one (renovation / closing paragraphs).
        main = page[page.find('id="main-content"'):]
        main = main[: main.find("Upcoming Events")] if "Upcoming Events" in main else main[:60000]
        notes = [text(p) for p in re.findall(r"<p[^>]*>(.*?)</p>", main, re.S)]
        notes = [n for n in notes if re.search(r"\b(closed|closing|close|renovation|reopen)", n, re.I) and len(n) > 40]
        amen = [text(x) for x in re.findall(r'class="nav-link amenity-toggle"[^>]*>(.*?)</button>', page, re.S)]
        mc = page.find('id="main-content"')
        bi = page.find("field--name-body", mc)
        body = page[bi: page.find("Upcoming Events", bi) if "Upcoming Events" in page[bi:] else bi + 20000] if bi > 0 else ""
        paras = [text(p) for p in re.findall(r"<p[^>]*>(.*?)</p>", body, re.S)]
        about = next((p for p in paras if len(p) > 80 and not re.search(r"renovat|clos|reopen|passport|appointment|Please note", p, re.I)), "")
        group = groups.get(s, "")
        status, status_note = "open", ""
        if group == "Under Renovation" or all_closed(week):
            status = "closed"
            notes = [n for n in notes if not past_dated(n) and not re.search(r"now (fully )?open", n, re.I)]
            status_note = notes[0] if notes else ("Closed for renovation." if group == "Under Renovation" else "Temporarily closed.")
        elif group == "Temporary Closing" and notes and not past_dated(notes[0]):
            status_note = notes[0]
        elif group == "Upcoming Closing":
            status_note = notes[0] if notes else "This branch is closing soon for work on the building. Check the branch page for dates."
        kind = "Pop-up library" if "pop-up" in s else "Research library" if s == "center-for-brooklyn-history" else "Central library" if s == "central" else "Branch library"
        out.append(dict(
            system="BPL", sourceSlug=s, name=title, borough="Brooklyn", address=address, crossStreet=f"at {cross.strip()}" if cross else "",
            lat=None, lng=None, phone=text(phone.group(1)).replace(".", "-") if phone else "",
            website=f"https://www.bklynlibrary.org/locations/{s}", type=kind, accessibility=text(access.group(1)) if access else "",
            hours=hours_string(week), status=status, statusNote=status_note, closedUntil="", closures=[], notices=[], subwayLines=lines or None,
            group=group, description=first_sentences(about, 2), amenities=nice_amenities(amen),
        ))
    holidays = []
    side = closings[closings.find("Holiday Closings"):]
    side = side[: side.find("</div>")]
    for name, dates in re.findall(r"<strong>(.*?)</strong>(.*?)(?=<strong>|$)", side, re.S):
        for d in re.findall(r"\w+day, (\w+ \d{1,2}, \d{4})", text(dates)):
            holidays.append({"date": dt.datetime.strptime(d, "%B %d, %Y").date().isoformat(), "name": text(name)})
    return out, holidays


# ---------------------------------------------------------------- QPL
QPL_NAMES = {"central-library": "Queens Central Library", "far-rockaway-teen": "Far Rockaway Teen Library", "langston-hughes": "Langston Hughes Library",
             "court-square": "Court Square Library", "mcgoldrick": "McGoldrick Library", "breezy-point": "Breezy Point Mobile Library"}


def qpl():
    listing = fetch("https://www.queenslibrary.org/about-us/locations", "qpl-locations.html")
    slugs = sorted(set(re.findall(r'href="/about-us/locations/([a-z0-9-]+)"', listing)))
    alerts_page = fetch("https://www.queenslibrary.org/special-alerts", "qpl-alerts.html")
    out = []
    for s in slugs:
        page = fetch(f"https://www.queenslibrary.org/about-us/locations/{s}", f"qpl-{s}.html", delay=1.5)
        title = text(re.search(r"<title>(.*?)</title>", page, re.S).group(1)).split("|")[0].strip()
        week = {}
        for d, slots in re.findall(r'item-label">(\w+day):\s*</td>\s*<td class="office-hours__item-slots">(.*?)</td>', page, re.S):
            slots = text(slots)
            week[d] = [] if "closed" in slots.lower() or not slots else [tuple(to24(x) for x in p.split("/")) for p in re.split(r",\s*", slots)]
        addr = re.search(r'<div id="address">\s*(.*?)\s*</br>\s*(.*?)\s*</div>', page, re.S)
        coords = re.search(r"locationdetailmap\.html\?[^&]*&amp;(-?[\d.]+)&amp;(-?[\d.]+)", page)
        if not addr:
            print(f"  QPL {s}: no address on page, skipped", file=sys.stderr)
            continue
        street, city = text(addr.group(1)), text(addr.group(2))
        phone = re.search(r'<div id="phone">\s*(.*?)\s*</div>', page, re.S)
        mob = re.search(r'<div id="mobility">\s*(.*?)\s*</div>', page, re.S)
        trains = re.findall(r"/images/trains/([a-z0-9]+)\.svg", page)
        # Branch alert modal ("<Branch> Alert")
        alert = ""
        m = re.search(r'<div class="modal-body">(.*?)</div>', page[page.find("block-branchalert"):], re.S) if "block-branchalert" in page else None
        if m:
            alert = text(m.group(1))
        if not week and not alert:
            about = page.find("About This Location")
            alert = text(page[about:about + 3000]).replace("About This Location", "", 1) if about > 0 else ""
        status, status_note = "open", ""
        closed_words = re.search(r"(temporarily closed|is closed|closed for|will be closed|remain closed|closed until)", alert, re.I)
        if all_closed(week) or (closed_words and not re.search(r"remain open", alert, re.I)):
            status = "closed" if all_closed(week) or re.search(r"temporarily closed|closed for|remain closed|closed until", alert, re.I) else "open"
            status_note = first_sentences(alert) if alert and not past_dated(alert) else ("Temporarily closed." if status == "closed" else "")
        elif alert and not past_dated(alert):
            status_note = first_sentences(alert, 1)
        name = QPL_NAMES.get(s, title if title.lower().endswith(("library", "center")) else f"{title} Library")
        ab = page.find("About This Location")
        about = text(page[ab:page.find("Getting Here", ab) if ab > 0 else ab]).replace("About This Location", "", 1) if ab > 0 else ""
        q_amen = []
        drop = re.search(r'<div id="dropoff">\s*(.*?)\s*</div>', page, re.S)
        if drop and text(drop.group(1)):
            q_amen.append("24/7 book drop")
        for pat, label in [(r"Remote Printing", "Printing"), (r"Extended Wi-Fi", "Wi-Fi outside, 24/7"), (r"Teen Center", "Teen center"), (r"Adult Learning Center", "Adult learning center")]:
            if re.search(pat, about):
                q_amen.append(label)
        out.append(dict(
            system="QPL", sourceSlug=s, name=name, borough="Queens", address=f"{street}, {city}",
            neighborhood=re.sub(r",.*", "", city).strip(), crossStreet="",
            lat=float(coords.group(1)) if coords else None, lng=float(coords.group(2)) if coords else None,
            phone=text(phone.group(1)).replace("(", "").replace(") ", "-") if phone else "",
            website=f"https://www.queenslibrary.org/about-us/locations/{s}",
            type="Central library" if s == "central-library" else "Teen library" if "teen" in s else "Branch library",
            accessibility=text(mob.group(1)) if mob else "", hours=hours_string(week), status=status, statusNote=status_note, closedUntil="",
            closures=[], notices=[], subwayLines=[t.upper() for t in dict.fromkeys(trains)] or None,
            description="", amenities=q_amen,  # QPL's "About" text is the same welcome message on every branch
        ))
    main = alerts_page[alerts_page.find('role="main"'):]
    main = main[main.find(">") + 1:]
    main = re.sub(r"<script.*?</script>|<style.*?</style>", "", main, flags=re.S)
    sys_alert = re.sub(r"\s+", " ", text(main.split("Facebook Icon")[0]))
    return out, sys_alert[:600]


# Library amenity names -> short chip labels, most useful first.
AMENITY_LABELS = [
    (r"laptops? (for public use|loan)", "Laptop loans"), (r"computers for public use", "Public computers"),
    (r"wireless|wi-?fi", "Free Wi-Fi"), (r"electric outlets", "Outlets"), (r"printers? \(color\)|printing", "Printing"),
    (r"meeting room|small group", "Meeting rooms"), (r"public restrooms", "Restrooms"), (r"document scanner", "Scanners"),
    (r"after-hours returns|book drop box \(24", "24/7 book drop"), (r"notary", "Notary"), (r"braille|talking books", "Braille & talking books"),
    (r"tool", "Tool library"), (r"bicycle rack", "Bike rack"),
]


def nice_amenities(names):
    out = []
    for pat, label in AMENITY_LABELS:
        if any(re.search(pat, n, re.I) for n in names) and label not in out:
            out.append(label)
    return out


MONTHS = "January February March April May June July August September October November December".split()


def past_dated(s):
    """True when every date mentioned ('Friday, October 9') is already past, so the notice is stale."""
    found = re.findall(r"(" + "|".join(MONTHS) + r")\s+(\d{1,2})(?:st|nd|rd|th)?\b", s)
    if not found:
        return False
    dates = []
    for mon, d in found:
        try:
            x = dt.date(TODAY.year, MONTHS.index(mon) + 1, int(d))
        except ValueError:
            continue
        if x < TODAY - dt.timedelta(days=180):
            x = x.replace(year=TODAY.year + 1)
        dates.append(x)
    return bool(dates) and all(x < TODAY for x in dates)


def merge_days(closures):
    out = []
    for c in sorted(closures, key=lambda x: x["start"]):
        if out and out[-1]["note"] == c["note"] and (dt.date.fromisoformat(c["start"]) - dt.date.fromisoformat(out[-1]["end"])).days <= 1:
            out[-1]["end"] = max(out[-1]["end"], c["end"])
        else:
            out.append(dict(c))
    return out


def first_sentences(s, n=2):
    parts = re.split(r"(?<=[.!])\s+", re.sub(r"\s+", " ", s).strip())
    return " ".join(parts[:n])[:400]


def day_hours(hours, short):
    return dict(seg.split(" ", 1) for seg in hours.split("; "))[short]


def set_day(hours, short, value):
    return "; ".join(f"{d} {value}" if d == short else f"{d} {h}" for d, h in (seg.split(" ", 1) for seg in hours.split("; ")))


def fix_qpl_holiday_week(q, bpl_holidays, qpl_alert):
    """QPL branch pages show THIS week's hours, so a holiday shows as 'Closed' on that weekday at every branch.
    For such days, reuse the hours from the last good run; if there is none, mark the day 'unconfirmed'
    (the site then says 'check the branch page' instead of showing a false 'Closed')."""
    prev = {}
    if os.path.exists(OUT):
        for r in json.load(open(OUT))["libraries"]:
            prev[r["id"]] = r
    holidays = {h["date"] for h in bpl_holidays}
    if re.search(r"\bclosed\b", qpl_alert, re.I):
        for mon, d in re.findall(r"(" + "|".join(MONTHS) + r")\s+(\d{1,2})\b", qpl_alert):
            holidays.add(dt.date(TODAY.year, MONTHS.index(mon) + 1, int(d)).isoformat())
    sunday = TODAY - dt.timedelta(days=(TODAY.weekday() + 1) % 7)
    open_rows = [r for r in q if r["status"] == "open"]
    for i in range(7):
        day = sunday + dt.timedelta(days=i)
        short = day.strftime("%a")
        if day.isoformat() not in holidays or any(day_hours(r["hours"], short) != "Closed" for r in open_rows):
            continue
        print(f"  QPL: {short} {day} is a holiday; every branch shows Closed, so that weekday's regular hours are carried over")
        for r in q:
            r.setdefault("unconfirmedDays", [])
            old = prev.get(f"QPL-{r['sourceSlug']}")
            if old and short not in old.get("unconfirmedDays", []):
                r["hours"] = set_day(r["hours"], short, day_hours(old["hours"], short))
            elif r["status"] == "open":
                r["unconfirmedDays"].append(short)
            r["closures"].append({"start": day.isoformat(), "end": day.isoformat(), "note": "Holiday closing"})


# ---------------------------------------------------------------- main
def describe_changes(old_rows, new_rows, stale, now, source):
    """Plain-English list of what changed since the last run (stale systems are skipped: their rows are kept as-is)."""
    old = {r["id"]: r for r in old_rows}
    new = {r["id"]: r for r in new_rows}
    out = []
    def add(r, text):
        out.append({"at": now, "by": source, "system": r["system"], "name": r["name"], "slug": r["slug"], "text": text})
    for i, r in new.items():
        o = old.get(i)
        if r["system"] in stale:
            continue
        if not o:
            add(r, "New branch on the library's website")
        elif o["status"] != r["status"]:
            add(r, f"Now temporarily closed: {r['statusNote'][:160]}" if r["status"] == "closed" else "Reopened")
        elif r["status"] == "closed" and o["statusNote"] != r["statusNote"]:
            add(r, f"Closure notice changed: {r['statusNote'][:160]}")
        elif r["status"] == "open" and o["hours"] != r["hours"] and not r.get("unconfirmedDays"):
            before = dict(seg.split(" ", 1) for seg in o["hours"].split("; "))
            after = dict(seg.split(" ", 1) for seg in r["hours"].split("; "))
            diff = [f"{d} {before.get(d)} -> {after[d]}" for d in after if before.get(d) != after[d]]
            add(r, "Hours changed: " + "; ".join(diff))
        elif o.get("closedUntil") != r.get("closedUntil") and r.get("closedUntil"):
            add(r, f"Reopening date: {r['closedUntil']}")
    for i, o in old.items():
        if i not in new and o["system"] not in stale:
            add(o, "No longer listed on the library's website")
    return out


def attempt(label, fn, prev_count):
    """Run one library system's scrape. A failure (site down, firewall, layout change) returns None."""
    try:
        result = fn()
        n = len(result[0]) if isinstance(result, tuple) else len(result)
        if prev_count and n < prev_count * 0.8:
            raise RuntimeError(f"only {n} branches found (last run had {prev_count})")
        return result
    except Exception as e:  # noqa: BLE001
        print(f"::warning::{label}: {e}. Keeping the last good {label} data.")
        return None


def main():
    prev = json.load(open(OUT)) if os.path.exists(OUT) else {"libraries": [], "holidays": {}, "systemAlerts": {}}
    prev_rows = {r["id"]: r for r in prev["libraries"]}
    count = lambda sys_: sum(1 for r in prev["libraries"] if r["system"] == sys_)
    try:
        load_stations()
    except Exception as e:  # noqa: BLE001
        print(f"::warning::MTA stations: {e}. Reusing last run's subway lines.")
    kept, stale = [], []

    print("NYPL…")
    rows = attempt("NYPL", nypl, count("NYPL"))
    if rows is None:
        rows, stale = [], stale + ["NYPL"]
    print(f"  {len(rows)} NYPL locations")
    print("BPL…")
    res = attempt("BPL", bpl, count("BPL"))
    b, bpl_holidays = res if res else ([], prev["holidays"].get("BPL", []))
    if res is None:
        stale.append("BPL")
    print(f"  {len(b)} BPL locations, {len(bpl_holidays)} holiday dates")
    print("QPL…")
    res = attempt("QPL", qpl, count("QPL"))
    q, qpl_alert = res if res else ([], prev["systemAlerts"].get("QPL", ""))
    if res is None:
        stale.append("QPL")
    print(f"  {len(q)} QPL locations")
    if len(stale) == 3:
        sys.exit("No library website could be read; data/libraries.json was not changed.")
    fix_qpl_holiday_week(q, bpl_holidays, qpl_alert)
    rows += b + q
    kept = [r for r in prev["libraries"] if r["system"] in stale]

    seen = {r["slug"] for r in kept}
    for r in rows:
        if r["lat"] is None:
            ll = geocode(r["address"])
            if ll:
                r["lat"], r["lng"] = ll
        if r["lat"] is None:
            print(f"  no coordinates for {r['name']}", file=sys.stderr)
            continue
        r.setdefault("neighborhood", "")
        if not r["neighborhood"]:
            r["neighborhood"] = neighborhood(r["lat"], r["lng"])
        if not r["subwayLines"]:
            r["subwayLines"] = lines_near(r["lat"], r["lng"]) if stations else []
        if not r["subwayLines"] and r.get("system") and f"{r['system']}-{r['sourceSlug']}" in prev_rows:
            r["subwayLines"] = prev_rows[f"{r['system']}-{r['sourceSlug']}"].get("subwayLines", [])
        slug = slugify(r["name"])
        if slug in seen:
            slug = f"{slug}-{slugify(r['borough'])}"
        seen.add(slug)
        r["slug"] = slug
        digits = re.sub(r"\D", "", r["phone"])
        if len(digits) == 10:
            r["phone"] = f"{digits[:3]}-{digits[3:6]}-{digits[6:]}"
        r.setdefault("unconfirmedDays", [])
        r["id"] = f"{r['system']}-{r['sourceSlug']}"
        r["lastChecked"] = TODAY.isoformat()
        r.pop("group", None)

    rows = [r for r in rows if r["lat"] is not None] + kept
    rows.sort(key=lambda r: (r["name"].lower()))
    data = {
        "generatedAt": dt.datetime.now().isoformat(timespec="minutes"),
        "systems": {
            "NYPL": {"name": "New York Public Library", "url": "https://www.nypl.org/locations", "boroughs": ["Manhattan", "Bronx", "Staten Island"]},
            "BPL": {"name": "Brooklyn Public Library", "url": "https://www.bklynlibrary.org/locations", "closingsUrl": "https://www.bklynlibrary.org/locations/closings", "boroughs": ["Brooklyn"]},
            "QPL": {"name": "Queens Public Library", "url": "https://www.queenslibrary.org/about-us/locations", "alertsUrl": "https://www.queenslibrary.org/special-alerts", "boroughs": ["Queens"]},
        },
        "holidays": {"BPL": bpl_holidays},
        "systemAlerts": {"QPL": qpl_alert},
        "staleSystems": stale,
        "libraries": rows,
    }
    # For the daily email: when each system was last read successfully, by which job, and what changed.
    now = dt.datetime.now().astimezone().isoformat(timespec="minutes")
    source = os.environ.get("REFRESH_SOURCE", "manual")
    checked = dict(prev.get("systemsChecked") or {})
    for sys_ in ("NYPL", "BPL", "QPL"):
        if sys_ not in stale:
            checked[sys_] = {"at": now, "by": source}
        else:
            checked.setdefault(sys_, {"at": prev.get("generatedAt", ""), "by": "earlier run"})
    data["systemsChecked"] = checked
    data["lastRun"] = {"at": now, "by": source, "stale": stale}
    data["changeLog"] = (describe_changes(prev["libraries"], rows, stale, now, source) + (prev.get("changeLog") or []))[:200]
    json.dump(data, open(OUT, "w"), indent=1, ensure_ascii=False)
    closed = [r for r in rows if r["status"] == "closed"]
    print(f"Wrote {len(rows)} libraries to data/libraries.json ({len(closed)} temporarily closed)"
          + (f"; kept last good data for {', '.join(stale)}" if stale else ""))


if __name__ == "__main__":
    main()
