"""Phase 3: free Shape Up NYC fitness classes -> data/shapeup.json.

Source: NYC Parks' official "NYC Parks Public Events - Upcoming 14 Days" dataset on NYC Open Data
(https://data.cityofnewyork.us/d/w3wp-dpdi), filtered to the "Shape Up NYC" category. It's a public JSON API
meant for automated use, so this runs from GitHub Actions every morning (no scraping, no Mac needed).
The feed only covers the next 14 days.

The feed has no street address or accessibility flag, so those come from data/shapeup_venues.json: venues we
already know, keyed by the feed's exact coordinates. The script keeps that file up to date by itself. A new
venue just shows without an address until one is added there by hand.

Run:  python3 scripts/shapeup.py     (a few seconds)
If the feed can't be read or looks too small, nothing is written and the script exits with an error,
so the site keeps the last good class list.
"""
import datetime as dt
import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "shapeup.json")
VENUES = os.path.join(ROOT, "data", "shapeup_venues.json")
FEED = "https://data.cityofnewyork.us/resource/w3wp-dpdi.json"
LIST = "https://www.nycgovparks.org/events/shape-up-nyc"  # shown on the site as "Full schedule"
BASE = "https://www.nycgovparks.org"
UA = "NYCFreeGuide/1.0 (+https://nycfreeguide.com)"
NY = ZoneInfo("America/New_York")
MIN_CLASSES = 50  # 14 days usually holds 200+; fewer than this means the feed is broken
BOROUGH_BY_PREFIX = {"B": "Brooklyn", "M": "Manhattan", "Q": "Queens", "X": "Bronx", "R": "Staten Island"}


def fetch_feed():
    params = {"$where": "categories like '%Shape Up NYC%'", "$limit": "5000", "$order": "starttime"}
    url = FEED + "?" + urllib.parse.urlencode(params)
    headers = {"User-Agent": UA, "Accept": "application/json"}
    if os.environ.get("NYC_OPEN_DATA_APP_TOKEN"):  # optional; raises the rate limit
        headers["X-App-Token"] = os.environ["NYC_OPEN_DATA_APP_TOKEN"]
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers=headers)
            return json.loads(urllib.request.urlopen(req, timeout=60).read().decode("utf-8"))
        except Exception as e:  # noqa: BLE001
            print(f"  retry {attempt + 1}: {e}", file=sys.stderr)
            time.sleep(10 * (attempt + 1))
    raise RuntimeError("Could not read the NYC Open Data feed")


def text(s):
    s = re.sub(r"<[^>]+>", " ", s or "")
    return re.sub(r"\s+", " ", html.unescape(s)).replace("\xa0", " ").strip()


def category(title, desc):
    t = f"{title} {desc}".lower()
    if re.search(r"yoga|pilates|stretch|tai chi|qigong|meditat|mindful|barre", t):
        return "Yoga"
    if re.search(r"zumba|dance|salsa|hip.?hop|bachata|soca|line danc|step|bollywood|afro|merengue|cardio party", t):
        return "Dance fitness"
    return "Strength & cardio"


def coord_key(lat, lng):
    return f"{float(lat):.6f},{float(lng):.6f}"


def ny_iso(s):
    """Feed times have no offset ("2026-11-10T08:00:00.000"); they're New York local time."""
    return dt.datetime.fromisoformat(s[:19]).replace(tzinfo=NY).isoformat()


def load_venues():
    try:
        venues = json.load(open(VENUES, encoding="utf-8"))
    except FileNotFoundError:
        venues = {}
    # Learn from the current class list too, so nothing already known is ever lost.
    try:
        for c in json.load(open(OUT, encoding="utf-8"))["classes"]:
            if c.get("lat") is None:
                continue
            v = venues.setdefault(coord_key(c["lat"], c["lng"]), {"park": c["park"], "address": c["address"],
                                                                 "borough": c["borough"], "parkUrl": c.get("parkUrl", ""),
                                                                 "accessibleRooms": []})
            for k in ("park", "address", "borough", "parkUrl"):
                v[k] = v.get(k) or c.get(k) or ""
            if c.get("accessible") and c["room"] not in v["accessibleRooms"]:
                v["accessibleRooms"].append(c["room"])
    except (FileNotFoundError, KeyError, ValueError):
        pass
    return venues


def to_class(r, venues):
    url = (r.get("link") or {}).get("url", "").replace("http://", "https://")
    path = urllib.parse.urlparse(url).path
    title = text(r.get("title"))
    canceled = bool(re.match(r"cancell?ed\s*[:\-]", title, re.I))
    title = re.sub(r"^cancell?ed\s*[:\-]\s*", "", title, flags=re.I)
    desc = text(r.get("description"))
    location = text(r.get("location"))
    m = re.match(r"(.*?)\s*\(in (.*)\)$", location)
    room, park = (m.group(1), m.group(2)) if m else (location, location)
    lat = lng = None
    try:
        lat, lng = (float(x) for x in (r.get("coordinates") or "").split(","))
    except ValueError:
        pass
    v = venues.get(coord_key(lat, lng), {}) if lat is not None else {}
    parkid = (r.get("parkids") or "").split(",")[0].strip().upper()
    virtual = "virtual" in location.lower()
    if virtual:  # the feed pins online classes to a placeholder spot in Midtown
        lat = lng = None
        v = {}
    return {
        "id": path.strip("/").replace("events/", "", 1).replace("/", "-") or f"guid-{r.get('guid')}",
        "title": title,
        "url": url or LIST,
        "start": ny_iso(r["starttime"]),
        "end": ny_iso(r.get("endtime") or r["starttime"]),
        "room": room,
        "park": v.get("park") or park,
        "address": v.get("address", ""),
        "borough": "Online" if virtual else v.get("borough") or BOROUGH_BY_PREFIX.get(parkid[:1], ""),
        "description": desc,
        "accessible": room in v.get("accessibleRooms", []),
        "canceled": canceled,
        # Category from the title and opening sentence only: the feed's full descriptions add site notes
        # ("stretch before class", "step-free entrance") that would mislabel classes.
        "category": category(title, re.split(r"(?<=[.!?])\s", desc, maxsplit=1)[0]),
        "lat": lat,
        "lng": lng,
        "parkUrl": v.get("parkUrl") or (f"{BASE}/parks/{parkid}" if parkid else ""),
    }


def main():
    venues = load_venues()
    rows = fetch_feed()
    today = dt.datetime.now(NY).date().isoformat()
    seen, out = set(), []
    for r in rows:
        if not r.get("starttime") or r["starttime"][:10] < today:
            continue
        c = to_class(r, venues)
        if c["id"] in seen:
            continue
        seen.add(c["id"])
        out.append(c)
    if len(out) < MIN_CLASSES:
        sys.exit(f"Only {len(out)} Shape Up classes in the feed (expected {MIN_CLASSES}+). Keeping the last good list.")
    # Venues without a borough (new non-park venue): borrow it from the nearest class that has one.
    known = [e for e in out if e["borough"] and e["lat"] is not None]
    for e in out:
        if not e["borough"] and e["lat"] is not None and known:
            e["borough"] = min(known, key=lambda k: (k["lat"] - e["lat"]) ** 2 + (k["lng"] - e["lng"]) ** 2)["borough"]
    out.sort(key=lambda e: (e["start"], e["title"]))
    data = {"generatedAt": dt.datetime.now(NY).isoformat(timespec="seconds"), "source": LIST,
            "feed": "https://data.cityofnewyork.us/d/w3wp-dpdi", "classes": out}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    with open(VENUES, "w", encoding="utf-8") as f:
        json.dump(dict(sorted(venues.items())), f, ensure_ascii=False, indent=1)
    no_addr = sorted({e["park"] for e in out if not e["address"] and e["borough"] != "Online"})
    days = sorted({e["start"][:10] for e in out})
    print(f"Wrote {len(out)} classes ({days[0]} to {days[-1]}) -> {OUT}")
    if no_addr:
        print(f"  {len(no_addr)} venue(s) without a street address (add to data/shapeup_venues.json): {', '.join(no_addr)}")


if __name__ == "__main__":
    main()
