"""Phase 3: free Shape Up NYC fitness classes -> data/shapeup.json.

Source: NYC Parks' own event listings, https://www.nycgovparks.org/events/shape-up-nyc (and /p2, /p3 ...).
Each page lists 50 dated classes with schema.org markup; the page's map data (eventsByLocationJSON)
gives each park's coordinates.

Run:  python3 scripts/shapeup.py           (about 30 seconds; pages are fetched politely, one per second)
Raw pages are cached in .verify/shapeup/ for the run date only.
"""
import datetime as dt
import html
import json
import os
import re
import sys
import time
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "shapeup.json")
CACHE = os.path.join(ROOT, ".verify", "shapeup")
TODAY = dt.date.today()
BASE = "https://www.nycgovparks.org"
LIST = BASE + "/events/shape-up-nyc"
UA = "Mozilla/5.0 (compatible; NYCFreeGuide/1.0; +https://nycfreeguide.com)"
MAX_PAGES = 40

os.makedirs(CACHE, exist_ok=True)


def fetch(url, cache_name):
    path = os.path.join(CACHE, f"{TODAY}-{cache_name}")
    if os.path.exists(path):
        return open(path, encoding="utf-8").read()
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "text/html"})
            body = urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace")
            time.sleep(1.0)
            open(path, "w", encoding="utf-8").write(body)
            return body
        except Exception as e:  # noqa: BLE001
            print(f"  retry {attempt + 1} {url}: {e}", file=sys.stderr)
            time.sleep(5 * (attempt + 1))
    raise RuntimeError(f"Could not fetch {url}")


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


def slugify(s):
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s.lower())).strip("-")


def parse_page(page):
    events, places = [], {}
    m = re.search(r"eventsByLocationJSON\s*=\s*(\[.*?\]);\s*\n", page, re.S)
    if m:
        for p in json.loads(m.group(1)):
            try:
                lat, lng = float(p["lat"]), float(p["lng"])
            except (TypeError, ValueError):
                continue
            for sub in p.get("locations") or []:
                for e in sub.get("events") or []:
                    places[e["link"]] = (lat, lng, p["name"], p.get("link") or "", p.get("borough") or "", p.get("address") or "")
    for block in re.split(r'(?=<div itemscope itemtype="http://schema.org/Event")', page)[1:]:
        link = re.search(r'class="event-title"[^>]*><a href="([^"]+)">(.*?)</a>', block, re.S)
        start = re.search(r'itemprop="startDate" content="([^"]+)"', block)
        if not link or not start:
            continue
        end = re.search(r'itemprop="endDate" content="([^"]+)"', block)
        loc = re.search(r'<h4 class="location".*?</h4>', block, re.S)
        loc_html = loc.group(0) if loc else ""
        room = re.search(r'itemprop="name">(.*?)</span>', loc_html, re.S)
        park = re.search(r"</span>\s*\(in (.*?)\)", loc_html, re.S)
        street = re.search(r'itemprop="streetAddress" content="([^"]*)"', loc_html)
        borough = re.search(r'itemprop="addressLocality">(.*?)</span>', loc_html)
        desc = re.search(r'class="description">(.*?)</span>', block, re.S)
        href, title = link.group(1), text(link.group(2))
        canceled = bool(re.match(r"cancell?ed\s*[:\-]", title, re.I))
        title = re.sub(r"^cancell?ed\s*[:\-]\s*", "", title, flags=re.I)
        place = places.get(href)
        virtual = "Virtual" in (text(room.group(1)) if room else "")
        events.append({
            "id": href.strip("/").replace("events/", "").replace("/", "-"),
            "title": title,
            "url": BASE + href,
            "start": start.group(1),
            "end": end.group(1) if end else start.group(1),
            "room": text(room.group(1)) if room else "",
            "park": text(park.group(1)) if park else (text(room.group(1)) if room else ""),
            "address": (html.unescape(street.group(1)) if street else "") or (place[5] if place else ""),
            "borough": "Online" if virtual else (text(borough.group(1)) if borough else "") or (place[4] if place else ""),
            "description": text(desc.group(1)) if desc else "",
            "accessible": "accessible.gif" in loc_html,
            "canceled": canceled,
            "category": category(title, text(desc.group(1)) if desc else ""),
            "lat": place[0] if place else None,
            "lng": place[1] if place else None,
            "parkUrl": BASE + place[3] if place and place[3] else "",
        })
    return events


def main():
    first = fetch(LIST, "p1.html")
    pages = [int(n) for n in re.findall(r"/events/shape-up-nyc/p(\d+)", first)]
    last = min(max(pages or [1]), MAX_PAGES)
    events = parse_page(first)
    for n in range(2, last + 1):
        events += parse_page(fetch(f"{LIST}/p{n}", f"p{n}.html"))
        print(f"  page {n}/{last}: {len(events)} classes", file=sys.stderr)
    seen, out = set(), []
    for e in events:
        if e["id"] in seen or e["start"][:10] < TODAY.isoformat():
            continue
        seen.add(e["id"])
        out.append(e)
    # Fill coordinates for classes whose park appeared on the map under another page.
    coords = {(e["park"], e["borough"]): (e["lat"], e["lng"], e["parkUrl"]) for e in out if e["lat"] is not None}
    for e in out:
        if e["lat"] is None and (e["park"], e["borough"]) in coords:
            e["lat"], e["lng"], e["parkUrl"] = coords[(e["park"], e["borough"])]
    # Non-park venues (libraries, senior centers) often have no borough: read it from the address or name,
    # else borrow it from the nearest class that has one.
    names = {"brooklyn": "Brooklyn", "queens": "Queens", "bronx": "Bronx", "staten island": "Staten Island",
             "manhattan": "Manhattan", "new york, ny": "Manhattan", "harlem": "Manhattan", "bpl": "Brooklyn", "qpl": "Queens"}
    known = [e for e in out if e["borough"] and e["lat"] is not None]
    for e in out:
        if e["borough"]:
            continue
        hay = f"{e['address']} {e['park']}".lower()
        hit = next((v for k, v in names.items() if k in hay), None)
        if not hit and e["lat"] is not None and known:
            hit = min(known, key=lambda k: (k["lat"] - e["lat"]) ** 2 + (k["lng"] - e["lng"]) ** 2)["borough"]
        e["borough"] = hit or ""
    out.sort(key=lambda e: (e["start"], e["title"]))
    data = {"generatedAt": dt.datetime.now().astimezone().isoformat(timespec="seconds"), "source": LIST, "classes": out}
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    missing = sum(1 for e in out if e["lat"] is None)
    days = sorted({e["start"][:10] for e in out})
    print(f"Wrote {len(out)} classes ({days[0] if days else '-'} to {days[-1] if days else '-'}), {missing} without coordinates -> {OUT}")


if __name__ == "__main__":
    main()
