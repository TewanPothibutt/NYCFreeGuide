#!/bin/bash
# Mac daily refresh: Shape Up NYC classes + all public libraries -> commit -> push to GitHub -> Vercel publishes.
# Run by the launchd job ~/Library/LaunchAgents/com.nycfreeguide.daily-refresh.plist (every morning, 8:00 AM).
#
# Why the Mac: nycgovparks.org (Shape Up) and bklynlibrary.org (Brooklyn libraries) block data-center servers
# such as GitHub's, but they work from home internet. NYPL and Queens are also refreshed by GitHub at 8:00 AM.
#
# It works in its own copy of the GitHub repository, ~/nycfreeguide-bot (reset to GitHub's latest each run),
# so edits in the Desktop folder are never touched or published. macOS also blocks background jobs from
# reading the Desktop, which is another reason for the separate copy.
#
# Run by hand:   launchctl kickstart gui/$(id -u)/com.nycfreeguide.daily-refresh
# Turn off:      launchctl bootout gui/$(id -u)/com.nycfreeguide.daily-refresh
# Log:           ~/Library/Logs/nycfreeguide-refresh.log

# Everything runs inside main(): bash reads the whole function before starting, so updating this file
# (which happens when the copy is reset to GitHub's latest) can't break a run in progress.
main() {
  export PATH="/opt/homebrew/bin:/opt/anaconda3/bin:/usr/local/bin:/usr/bin:/bin"
  export GH_CONFIG_DIR="$HOME/Library/Application Support/gh" # GitHub sign-in (~/.config is not writable on this Mac)
  set -uo pipefail

  local REPO="https://github.com/TewanPothibutt/NYCFreeGuide.git"
  local BOT="$HOME/nycfreeguide-bot"
  local LOCK="/tmp/nycfreeguide-refresh.lock"
  local MIN_CLASSES=200 # fewer than this means the Shape Up scrape went wrong; keep the live data
  local problems=() summary=() COUNT_SHAPEUP=""
  git_() { git -c credential.helper= -c "credential.helper=!gh auth git-credential" "$@"; }

  notify() { osascript -e "display notification \"$1\" with title \"NYCFreeGuide daily refresh\"" >/dev/null 2>&1 || true; }
  fail() { echo "FAILED: $*"; notify "Failed: $*"; exit 1; }

  mkdir "$LOCK" 2>/dev/null || { echo "Another refresh is running; skipping."; exit 0; }
  trap "rm -rf '$LOCK'" EXIT # expand now: LOCK is local and gone when the EXIT trap runs
  echo "=== $(date '+%Y-%m-%d %H:%M:%S') daily refresh ==="

  # Wait up to 10 minutes for the network (the Mac may have just woken up).
  local i
  for i in $(seq 1 20); do
    curl -s -o /dev/null --max-time 15 https://github.com && break
    [ "$i" = 20 ] && fail "no internet"
    sleep 30
  done

  # Fresh copy of GitHub's latest.
  if [ ! -d "$BOT/.git" ]; then git_ clone -q "$REPO" "$BOT" || fail "couldn't download from GitHub"; fi
  cd "$BOT" || fail "missing $BOT"
  git_ fetch -q origin main || fail "couldn't reach GitHub"
  git reset -q --hard origin/main
  git config user.name "nycfreeguide-mac"
  git config user.email "tewan.p1@gmail.com"

  # 1) Shape Up NYC classes (commit only when the classes themselves changed)
  local DATA="data/shapeup.json"
  if python3 scripts/shapeup.py; then
    local COUNT
    COUNT=$(python3 -c "import json;print(len(json.load(open('$DATA'))['classes']))")
    COUNT_SHAPEUP="$COUNT"
    if [ "$COUNT" -lt "$MIN_CLASSES" ]; then
      git checkout -q -- "$DATA"; problems+=("Shape Up: only $COUNT classes scraped")
    elif python3 - "$DATA" <<'EOF'
import json, subprocess, sys
new = json.load(open(sys.argv[1]))["classes"]
old = json.loads(subprocess.run(["git", "show", "HEAD:" + sys.argv[1]], capture_output=True, text=True).stdout or "{}").get("classes")
sys.exit(0 if new == old else 1)
EOF
    then
      git checkout -q -- "$DATA"; echo "Shape Up: no class changes ($COUNT classes)."
    else
      git add "$DATA"; summary+=("$COUNT Shape Up classes")
    fi
  else
    git checkout -q -- "$DATA"; problems+=("Shape Up scraper error")
  fi

  # 2) Libraries (the script keeps a system's last good data if its site can't be read)
  if REFRESH_SOURCE=mac python3 scripts/libraries.py; then
    git add data/libraries.json data/library_geocode_cache.json
    git diff --cached --quiet -- data/libraries.json || summary+=("libraries")
  else
    git checkout -q -- data/libraries.json data/library_geocode_cache.json; problems+=("libraries script error")
  fi

  # 3) Run record for the daily email (data/mac-run.json): proves the Mac ran today, and what went wrong if anything.
  printf '%s\n' "${problems[@]+"${problems[@]}"}" | python3 scripts/mac_run_record.py "$COUNT_SHAPEUP"
  git add data/mac-run.json

  if git diff --cached --quiet; then
    echo "Nothing changed. Nothing to publish."
  else
    git commit -q --no-verify -m "Mac daily refresh $(date +%F): ${summary[*]}"
    # GitHub's own 8:00 job may have pushed in the meantime: rebase on it and try again.
    for i in 1 2 3; do
      git_ push -q origin HEAD:main && { echo "Pushed: ${summary[*]}. Vercel publishes in about a minute."; break; }
      [ "$i" = 3 ] && fail "couldn't upload to GitHub"
      sleep 20; git_ pull -q --rebase origin main || fail "couldn't merge with GitHub's latest"
    done
  fi

  if [ ${#problems[@]} -gt 0 ]; then
    echo "Problems: ${problems[*]}"
    notify "${problems[*]}"
  fi
  echo "Done $(date '+%H:%M:%S')"
}
main "$@"
exit
