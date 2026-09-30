import sys, re, html, os
sys.path.insert(0,'scripts')
from base_rows import ROWS
KW = re.compile(r"(\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\b.*\d|\d{1,2}(:\d\d)?\s*(am|pm|a\.m|p\.m)|\bhours\b|\bclosed\b|\bNY\s*1\d{4}|New York,? NY|Brooklyn,? NY|Bronx,? NY|Queens|Staten Island,? NY|\bfree\b|suggested|pay what|admission|\$\d)", re.I)
def text(path):
    s = open(path, encoding='utf-8', errors='ignore').read()
    s = re.sub(r"(?is)<(script|style|noscript|svg)[^>]*>.*?</\1>", " ", s)
    s = re.sub(r"(?i)<br\s*/?>|</(p|div|li|h\d|tr|td|span|a)>", "\n", s)
    s = re.sub(r"<[^>]+>", " ", s)
    s = html.unescape(s)
    lines = [re.sub(r"\s+"," ",l).strip() for l in s.split("\n")]
    return [l for l in lines if l]
ids = sys.argv[1:]
for r in ROWS:
    if ids and r[0] not in ids: continue
    p = f".verify/html/{r[0]}.html"
    if r[1]=="No" or not os.path.exists(p): continue
    ls = text(p)
    hits=[]; seen=set()
    for l in ls:
        if len(l)>220: l=l[:220]
        if KW.search(l) and l not in seen:
            seen.add(l); hits.append(l)
    print(f"=== {r[0]} {r[3]} ({len(ls)} lines)")
    for h in hits[:28]: print("  ", h)
