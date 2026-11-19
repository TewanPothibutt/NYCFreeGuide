"""Merge base sheet rows + verified enrichment + geocodes into data/museums.csv (same columns as the Google Sheet)."""
import csv, json, os, sys, time, urllib.parse, urllib.request
sys.path.insert(0, os.path.dirname(__file__))
from base_rows import ROWS
from enrich import DATA, V

COLS = "id,show_on_site,review_reason,name,slug,borough,neighborhood,admission_type,dcla_label,who_qualifies,admission_note,category,website,address,latitude,longitude,subway_lines,hours,description,photo_url,photo_credit,featured,last_verified,source,pills".split(",")
CACHE = "data/geocode_cache.json"
cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
photos = json.load(open("data/photos.json")) if os.path.exists("data/photos.json") else {}

def geocode(q):
    if q in cache: return cache[q]
    url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode({"q": q, "format": "json", "limit": 1, "countrycodes": "us"})
    req = urllib.request.Request(url, headers={"User-Agent": "NYCFreeGuide-build/1.0 (tewan.p1@gmail.com)"})
    res = json.load(urllib.request.urlopen(req)); time.sleep(1.1)
    cache[q] = [float(res[0]["lat"]), float(res[0]["lon"])] if res else None
    json.dump(cache, open(CACHE, "w"), indent=1)
    return cache[q]

out = []
for (id_, show, reason, name, slug, borough, atype, dcla, who, note, cat, web) in ROWS:
    e = DATA.get(id_, {})
    r = dict(zip(COLS, [""] * len(COLS)))
    r.update(id=id_, show_on_site=show, review_reason=reason, name=name, slug=slug, borough=e.get("borough", borough),
             admission_type=atype, dcla_label=dcla, who_qualifies=who, admission_note=e.get("note", note), category=cat,
             website=web, featured="No", source="NYC DCLA, updated July 2026")
    if e.get("flag"):
        r["review_reason"] = (reason + " | " if reason else "") + e["flag"]
    r.update(neighborhood=e.get("n", ""), address=e.get("a", ""), subway_lines=e.get("s", ""), hours=e.get("h", ""), description=e.get("d", ""))
    if r["address"]:
        ll = OVERRIDE.get(id_) if (OVERRIDE := json.load(open("data/latlng_overrides.json")) if os.path.exists("data/latlng_overrides.json") else {}) else None
        ll = ll or geocode(r["address"]) or geocode(f"{name}, {r['borough']}, New York")
        if ll: r["latitude"], r["longitude"] = f"{ll[0]:.6f}", f"{ll[1]:.6f}"
    if id_ in photos:
        r["photo_url"], r["photo_credit"] = photos[id_]["url"], photos[id_]["credit"]
    if show == "Yes" and e and e.get("verified", True) and e.get("h"):
        r["last_verified"] = V
    out.append(r)

with open("data/museums.csv", "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=COLS); w.writeheader(); w.writerows(out)
live = [r for r in out if r["show_on_site"] == "Yes" and r["last_verified"]]
print("rows", len(out), "| show Yes", sum(r["show_on_site"] == "Yes" for r in out), "| live (Yes + verified)", len(live),
      "| missing coords", [r["id"] for r in live if not r["latitude"]])
