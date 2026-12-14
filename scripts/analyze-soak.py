#!/usr/bin/env python3
"""分析 P2 soak 的 metrics.csv（默认取 g0-soak 最新目录，或 argv[1] 指定目录）。"""
import csv
import glob
import os
import sys
import datetime
import collections

base = sys.argv[1] if len(sys.argv) > 1 else None
if base is None:
    ds = sorted(glob.glob("g0-soak/*/"), key=os.path.getmtime)
    if not ds:
        print("NO g0-soak dir")
        sys.exit(1)
    base = ds[-1]

path = os.path.join(base, "metrics.csv")
rows = list(csv.DictReader(open(path, encoding="utf-8-sig")))
if not rows:
    print("EMPTY", path)
    sys.exit(1)

n = len(rows)
first, last = rows[0], rows[-1]


def num(x):
    try:
        return float(x)
    except Exception:
        return None


def iso(x):
    return datetime.datetime.fromisoformat(x)


dur = round((iso(last["timestamp"]) - iso(first["timestamp"])).total_seconds() / 60, 1)
locked = sum(1 for r in rows if r["locked"] == "True")
we = sum(1 for r in rows if not r["winRect"])
rf = sum(1 for r in rows if r["responding"] == "False")
abort = sum(1 for r in rows if r["note"] and "ABORT" in r["note"])
ws = [num(r["workingSetMB"]) for r in rows]
ws = [x for x in ws if x is not None]
shots = [
    (r["timestamp"][11:19], num(r["blackRatioPct"]), r["locked"], r["screenshot"])
    for r in rows
    if r["blackRatioPct"]
]
blacks = [s[1] for s in shots]

print("dir", base)
print("rows", n, "dur_min", dur, "first", first["timestamp"][11:19], "last", last["timestamp"][11:19])
print("lockedTrue", locked, "winRectEmpty", we, "respFalse", rf, "abort", abort)
print("ws_min", min(ws), "ws_max", max(ws))
print("shots", len(shots), "black_max", (max(blacks) if blacks else None),
      "gt90", sum(1 for x in blacks if x >= 90))

susp = [s for s in shots if s[1] is not None and s[1] >= 90 and s[2] == "False"]
print("suspicious(black>=90 & unlocked)", len(susp))
for s in susp[:15]:
    print("SUSP", s)

buck = collections.Counter()
for x in blacks:
    k = ">=95" if x >= 95 else "80-95" if x >= 80 else "50-80" if x >= 50 else "0-50" if x > 0 else "0"
    buck[k] += 1
print("black_buckets", dict(buck))

lk = [r["timestamp"][11:19] for r in rows if r["locked"] == "True"]
print("locked_rows", lk[:10], "total", len(lk))