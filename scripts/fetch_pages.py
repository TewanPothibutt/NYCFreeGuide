import sys, os, re, html, concurrent.futures, subprocess
sys.path.insert(0, 'scripts')
from base_rows import ROWS
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36"
def fetch(row):
    id_, show, *_ , url = row
    if show == "No": return id_, "skip"
    out = f".verify/html/{id_}.html"
    r = subprocess.run(["curl","-sL","--compressed","-m","25","-A",UA,"-o",out,"-w","%{http_code}",url],capture_output=True,text=True)
    return id_, r.stdout
with concurrent.futures.ThreadPoolExecutor(12) as ex:
    for id_, code in ex.map(fetch, ROWS):
        print(id_, code)
