"""Find a Wikimedia Commons lead image for each live museum via its Wikipedia article. Writes data/photos.json."""
import csv, json, re, sys, time, urllib.parse, urllib.request, html
UA = {"User-Agent": "NYCFreeGuide-build/1.0 (tewan.p1@gmail.com)"}
def api(host, **p):
    p.update(format="json", formatversion=2)
    return json.load(urllib.request.urlopen(urllib.request.Request(f"https://{host}/w/api.php?" + urllib.parse.urlencode(p), headers=UA)))
TITLES = json.load(open("data/wiki_titles.json")) if len(sys.argv) > 1 else {}
out = {}
for r in csv.DictReader(open("data/museums.csv")):
    if r["show_on_site"] != "Yes" or not r["last_verified"]: continue
    title = TITLES.get(r["id"])
    if title is None:
        s = api("en.wikipedia.org", action="query", list="search", srsearch=f'{r["name"]} New York', srlimit=1)
        hits = s["query"]["search"]; title = hits[0]["title"] if hits else ""
    if not title: continue
    p = api("en.wikipedia.org", action="query", prop="pageimages", piprop="name", titles=title)["query"]["pages"][0]
    fn = p.get("pageimage")
    if not fn or re.search(r"logo|\.svg$|map|seal|flag", fn, re.I):
        print(r["id"], r["name"], "->", title, "| no usable image", fn); continue
    ii = api("commons.wikimedia.org", action="query", prop="imageinfo", titles="File:" + fn, iiprop="url|extmetadata", iiurlwidth=1200)["query"]["pages"][0]
    if ii.get("missing") or "imageinfo" not in ii:
        print(r["id"], r["name"], "->", title, "| not on Commons (likely non-free)", fn); continue
    info = ii["imageinfo"][0]; m = info["extmetadata"]
    artist = html.unescape(re.sub(r"<[^>]+>", "", m.get("Artist", {}).get("value", "Unknown"))).strip()
    lic = m.get("LicenseShortName", {}).get("value", "")
    if not re.search(r"CC|Public domain|PD", lic, re.I):
        print(r["id"], r["name"], "| license not free:", lic); continue
    out[r["id"]] = {"url": info["thumburl"], "credit": f"{artist} / Wikimedia Commons, {lic}", "page": info["descriptionurl"], "article": title}
    print(r["id"], r["name"][:34], "->", title, "|", fn[:50], "|", lic)
    time.sleep(0.2)
json.dump(out, open("data/photos.json", "w"), indent=1)
print(len(out), "photos")
