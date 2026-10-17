"""Writes data/mac-run.json for the daily refresh email. Usage: printf problems | python3 mac_run_record.py <shape-up-count>"""
import datetime
import json
import sys

count = sys.argv[1] if len(sys.argv) > 1 else ""
problems = [line.strip() for line in sys.stdin if line.strip()]
json.dump({
    "at": datetime.datetime.now().astimezone().isoformat(timespec="minutes"),
    "shapeUpClasses": int(count) if count.isdigit() else None,
    "problems": problems,
}, open("data/mac-run.json", "w"), indent=1)
