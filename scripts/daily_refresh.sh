#!/bin/bash
# Daily Shape Up NYC refresh: scrape -> commit data/shapeup.json -> deploy to production.
# Run by the launchd job ~/Library/LaunchAgents/com.nycfreeguide.daily-refresh.plist (every morning).
# Run by hand:   bash scripts/daily_refresh.sh
# Turn off:      launchctl bootout gui/$(id -u)/com.nycfreeguide.daily-refresh
#
# It deploys only the last commit plus the fresh class list (from a clean temp copy), so half-finished
# edits in this folder never go live. If the class list did not change, nothing is deployed.
# Log: ~/Library/Logs/nycfreeguide-refresh.log

export PATH="/opt/homebrew/bin:/opt/anaconda3/bin:/usr/local/bin:/usr/bin:/bin"
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DATA="data/shapeup.json"
LOCK="/tmp/nycfreeguide-refresh.lock"
MIN_CLASSES=200   # fewer than this means the scrape went wrong; keep the live data

fail() {
  echo "FAILED: $*"
  osascript -e "display notification \"$*\" with title \"NYCFreeGuide daily refresh failed\"" >/dev/null 2>&1 || true
  exit 1
}

mkdir "$LOCK" 2>/dev/null || { echo "Another refresh is running; skipping."; exit 0; }
WORK=""
trap 'rm -rf "$LOCK" ${WORK:+"$WORK"}' EXIT

cd "$ROOT"
echo "=== $(date '+%Y-%m-%d %H:%M:%S') daily refresh ==="

# Wait up to 10 minutes for the network (the Mac may have just woken up).
for i in $(seq 1 20); do
  curl -s -o /dev/null --max-time 15 https://www.nycgovparks.org >/dev/null && break
  [ "$i" = 20 ] && fail "no internet"
  sleep 30
done

python3 scripts/shapeup.py || { git checkout -- "$DATA"; fail "scraper error"; }

COUNT=$(python3 -c "import json;print(len(json.load(open('$DATA'))['classes']))")
[ "$COUNT" -ge "$MIN_CLASSES" ] || { git checkout -- "$DATA"; fail "only $COUNT classes scraped"; }

CHANGED=$(python3 - "$DATA" <<'EOF'
import json, subprocess, sys
new = json.load(open(sys.argv[1]))["classes"]
old = json.loads(subprocess.run(["git", "show", "HEAD:" + sys.argv[1]], capture_output=True, text=True).stdout or "{}").get("classes")
print("yes" if new != old else "no")
EOF
)
if [ "$CHANGED" = "no" ]; then
  git checkout -- "$DATA"
  echo "No class changes ($COUNT classes). Nothing to deploy."
  exit 0
fi

git commit -q --no-verify -m "Daily Shape Up NYC refresh: $COUNT classes" -- "$DATA"
echo "Committed $COUNT classes."

# Deploy from a clean copy of the last commit so uncommitted work in this folder is never published.
WORK="$(mktemp -d /tmp/nycfreeguide-deploy.XXXXXX)"
git archive HEAD | tar -x -C "$WORK"
cp -R .vercel "$WORK/.vercel"
cd "$WORK"
npx --yes vercel@63 deploy --prod --yes || fail "Vercel deploy error"
echo "Deployed. $(date '+%H:%M:%S')"
