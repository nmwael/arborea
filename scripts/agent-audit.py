#!/usr/bin/env python3
"""agent-audit: find problems in the opencode setup from its own session database.

Read-only. Standard library only. Run it where opencode runs (the devcontainer):

    python3 scripts/agent-audit.py                 # last 7 days, all sections
    python3 scripts/agent-audit.py --days 1        # today-ish
    python3 scripts/agent-audit.py --section errors,overlap
    python3 scripts/agent-audit.py --session ses_abc   # tool-call timeline of one session

Sections: overview, errors, edits, repeats, overlap, denied, spinning, burners, log.
It answers: which agent/tool fails most, which commands are repeated (loops), whether gate runs
overlap (they wipe each other's artifacts), which sessions burn tokens without changing files,
and what opencode itself logged. Data: <opencode data dir>/opencode.db and log/opencode.log.
"""
from __future__ import annotations

import argparse
import collections
import json
import os
import re
import signal
import sqlite3
import sys
import time

DATA = os.environ.get("OPENCODE_DATA", os.path.expanduser("~/.local/share/opencode"))
GATE_RE = re.compile(r"test:bdd|playwright test|gate\.sh|npm run build|npm test|vitest")
DENIED_RE = re.compile(r"denied|not allowed|permission|forbidden|hard.?limit|not permitted", re.I)
ALL = ["overview", "errors", "edits", "repeats", "overlap", "denied", "spinning", "burners", "log"]


def connect(path):
    if not os.path.exists(path):
        sys.exit(f"No database at {path} (set OPENCODE_DATA or run this inside the devcontainer).")
    return sqlite3.connect(f"file:{path}?mode=ro", uri=True)


def fmt_ms(ms):
    return time.strftime("%m-%d %H:%M:%S", time.localtime(ms / 1000)) if ms else "?"


def short(s, n=110):
    s = re.sub(r"\s+", " ", str(s)).strip()
    return s if len(s) <= n else s[: n - 1] + "…"


def norm_error(msg):
    """Collapse paths, numbers and quoted text so similar errors group together."""
    m = re.sub(r"/[\w./@-]+", "<path>", str(msg).split("\n")[0])
    m = re.sub(r"\d+", "N", m)
    m = re.sub(r"(['\"]).*?\1", "<q>", m)
    return short(m, 90)


def load(conn, since_ms):
    sessions = {}
    for row in conn.execute(
        "select id, parent_id, title, agent, model, directory, summary_files, tokens_input, tokens_output, "
        "tokens_cache_read, time_created, time_updated, idle_outcome, resume_attempts from session_v2 "
        "where time_updated >= ?", (since_ms,)):
        sessions[row[0]] = dict(zip(
            ["id", "parent", "title", "agent", "model", "dir", "files", "tin", "tout", "tcache", "created",
             "updated", "idle", "resume"], row))
    calls = []
    for sid, ordinal, created, data in conn.execute(
        "select session_id, ordinal, time_created, data from session_part where type='tool' and time_created >= ?",
        (since_ms,)):
        try:
            j = json.loads(data)
        except ValueError:
            continue
        st = j.get("state") or {}
        t = j.get("time") or {}
        calls.append({
            "sid": sid, "ord": ordinal, "tool": j.get("name", "?"), "status": st.get("status", "?"),
            "input": st.get("input") or {}, "error": (st.get("error") or {}).get("message", ""),
            "exit": (st.get("metadata") or {}).get("exit"),
            "start": t.get("ran") or t.get("created") or created, "end": t.get("completed"),
            "agent": (sessions.get(sid) or {}).get("agent") or "?",
        })
    return sessions, calls


def table(rows, header):
    if not rows:
        print("  (none)")
        return
    widths = [max(len(str(r[i])) for r in [header] + rows) for i in range(len(header))]
    for r in [header] + rows:
        print("  " + "  ".join(str(c).ljust(widths[i]) for i, c in enumerate(r)))


def h(title):
    print(f"\n== {title} " + "=" * max(3, 70 - len(title)))


def overview(sessions, calls, days):
    h(f"overview (last {days} d)")
    by = collections.defaultdict(lambda: [0, 0, 0, 0, 0, set()])
    for s in sessions.values():
        a = by[s["agent"] or "?"]
        a[0] += 1
        a[2] += s["tin"] or 0
        a[3] += s["tout"] or 0
        a[4] += s["tcache"] or 0
        a[5].add(re.sub(r"^.*/", "", json.loads(s["model"]).get("id", "?")) if s["model"] else "?")
    ncalls = collections.Counter(c["agent"] for c in calls)
    rows = [[ag, v[0], ncalls[ag], f"{v[2]/1e6:.1f}M", f"{v[3]/1e3:.0f}k", f"{v[4]/1e6:.1f}M", ",".join(sorted(v[5]))[:34]]
            for ag, v in sorted(by.items(), key=lambda x: -x[1][2])]
    table(rows, ["agent", "sessions", "tool calls", "input", "output", "cache read", "model"])
    top = sum(v[2] + v[4] for v in by.values())
    out = sum(v[3] for v in by.values())
    if out:
        print(f"  read:written token ratio = {top/out:.0f}:1 (high means long context re-read for little output)")


def errors(sessions, calls):
    h("tool errors by agent and tool")
    n = collections.Counter()
    e = collections.Counter()
    for c in calls:
        n[(c["agent"], c["tool"])] += 1
        if c["status"] == "error" or (c["tool"] == "shell" and c["exit"] not in (None, 0)):
            e[(c["agent"], c["tool"])] += 1
    rows = sorted(([ag, t, n[(ag, t)], e[(ag, t)], f"{100*e[(ag, t)]/n[(ag, t)]:.0f}%"] for (ag, t) in e),
                  key=lambda r: -r[3])[:14]
    table(rows, ["agent", "tool", "calls", "errors", "rate"])
    h("most common error messages")
    msgs = collections.Counter()
    for c in calls:
        if c["error"]:
            msgs[(c["tool"], norm_error(c["error"]))] += 1
    table([[v, t, m] for (t, m), v in msgs.most_common(10)], ["count", "tool", "message"])


def edits(sessions, calls):
    h("edit/write failures: does the agent re-read before retrying?")
    per = collections.defaultdict(list)
    for c in sorted(calls, key=lambda c: (c["sid"], c["start"])):
        per[c["sid"]].append(c)
    stale = blind = total = 0
    for seq in per.values():
        for i, c in enumerate(seq):
            if c["tool"] in ("edit", "write") and c["status"] == "error":
                total += 1
                nxt = seq[i + 1] if i + 1 < len(seq) else None
                if nxt and nxt["tool"] == c["tool"]:
                    blind += 1  # retried the same tool straight away without reading the file again
                if "Could not find" in c["error"] or "oldString" in c["error"]:
                    stale += 1
    print(f"  failed edit/write calls: {total}; 'oldString not found' (stale or imprecise context): {stale}; "
          f"retried at once without a read in between: {blind}")
    if total:
        print("  fix idea: tell the agent to re-read the file after a failed edit, or switch to larger unique anchors.")


def repeats(sessions, calls):
    h("repeated shell commands (possible loops)")
    cnt = collections.Counter()
    for c in calls:
        if c["tool"] == "shell":
            cmd = re.sub(r"\s+", " ", str(c["input"].get("command", ""))).strip()
            cnt[(c["sid"], cmd[:160])] += 1
    rows = [[v, short(sessions.get(sid, {}).get("agent", "?"), 12), sid[:14], short(cmd, 90)]
            for (sid, cmd), v in cnt.most_common(40) if v >= 4][:12]
    table(rows, ["times", "agent", "session", "command"])
    gate = collections.Counter()
    for c in calls:
        if c["tool"] == "shell" and re.search(r"test:bdd|playwright test|gate\.sh", str(c["input"].get("command", ""))):
            gate[c["sid"]] += 1
    if gate:
        print("  gate/bdd runs per session: " + ", ".join(f"{sid[:12]}={v}" for sid, v in gate.most_common(6)))


def overlap(sessions, calls):
    h("overlapping gate/BDD runs (they wipe each other's test-results)")
    runs = [c for c in calls if c["tool"] == "shell" and c["end"]
            and re.search(r"test:bdd|playwright test|gate\.sh", str(c["input"].get("command", "")))]
    runs.sort(key=lambda c: c["start"])
    pairs = []
    for i, a in enumerate(runs):
        for b in runs[i + 1:]:
            if b["start"] >= a["end"]:
                break
            pairs.append((a, b, min(a["end"], b["end"]) - b["start"]))
    print(f"  {len(runs)} gate runs, {len(pairs)} overlapping pairs")
    for a, b, ms in sorted(pairs, key=lambda p: -p[2])[:6]:
        print(f"   {fmt_ms(b['start'])}  {a['agent']}/{a['sid'][:8]} x {b['agent']}/{b['sid'][:8]}  overlap {ms/1000:.0f}s")
    if pairs:
        print("  fix idea: one gate at a time (lock in scripts/gate.sh) and a per-run output dir.")


def denied(sessions, calls):
    h("permission denials and path-limit hits")
    rows = [c for c in calls if c["error"] and DENIED_RE.search(c["error"])]
    by = collections.Counter((c["agent"], c["tool"], norm_error(c["error"])) for c in rows)
    table([[v, a, t, m] for (a, t, m), v in by.most_common(10)], ["count", "agent", "tool", "message"])
    if rows:
        print("  each hit is a persona trying something its rules forbid: either the task was routed wrong "
              "or a rule is too tight.")


def spinning(sessions, calls):
    h("spinning sessions (many tool calls, no files changed)")
    n = collections.Counter(c["sid"] for c in calls)
    rows = []
    for sid, k in n.most_common(60):
        s = sessions.get(sid) or {}
        if k >= 40 and not (s.get("files") or 0):
            rows.append([k, s.get("agent", "?"), sid[:14], fmt_ms(s.get("updated")), short(s.get("title", ""), 50)])
    table(rows[:10], ["tool calls", "agent", "session", "last active", "title"])
    idle = collections.Counter(s["idle"] or "-" for s in sessions.values())
    resumed = sum(1 for s in sessions.values() if (s["resume"] or 0) > 0)
    print(f"  idle outcomes: {dict(idle)}; sessions auto-resumed at least once: {resumed}")


def burners(sessions, calls):
    h("token burners")
    n = collections.Counter(c["sid"] for c in calls)
    rows = []
    for s in sorted(sessions.values(), key=lambda s: -((s["tin"] or 0) + (s["tcache"] or 0)))[:8]:
        rows.append([f"{((s['tin'] or 0) + (s['tcache'] or 0))/1e6:.1f}M", f"{(s['tout'] or 0)/1e3:.0f}k", n[s["id"]],
                     s["files"] or 0, s["agent"], s["id"][:14], short(s["title"], 44)])
    table(rows, ["read", "written", "calls", "files", "agent", "session", "title"])


def log_summary(days):
    h("opencode.log")
    path = os.path.join(DATA, "log", "opencode.log")
    if not os.path.exists(path):
        print("  (no log file)")
        return
    lv = collections.Counter()
    msgs = collections.Counter()
    with open(path, "r", errors="replace") as f:
        for line in f:
            m = re.search(r"\blevel=(ERROR|WARN|FATAL)\b", line)
            if m:
                lv[m.group(1)] += 1
                msg = re.search(r'message="([^"]*)"', line)
                cause = re.search(r'cause="([^"]*)"', line)
                key = (msg.group(1) if msg else line[m.end():]) + (f" :: {cause.group(1)}" if cause else "")
                msgs[(m.group(1), norm_error(key))] += 1
    print(f"  {os.path.getsize(path)/1e6:.1f} MB; levels: {dict(lv) or 'no ERROR/WARN lines (default log level hides them)'}")
    table([[v, lvl, m] for (lvl, m), v in msgs.most_common(6)], ["count", "level", "message"])
    if any("snapshot" in m for (_, m) in msgs):
        print("  snapshot failures: opencode's undo snapshots are failing; see the snapshot index under "
              "<data>/snapshot/<project>/ (a corrupt index is rebuilt each time and fails again).")
    print("  for more detail restart the service with --log-level debug (opencode service ... --log-level debug).")


def timeline(conn, sid):
    rows = conn.execute("select ordinal, time_created, data from session_part where session_id like ? and type='tool' "
                        "order by time_created", (sid + "%",)).fetchall()
    if not rows:
        sys.exit("no tool calls for that session id")
    h(f"timeline {sid} ({len(rows)} tool calls)")
    for ordinal, ts, data in rows:
        j = json.loads(data)
        st = j.get("state") or {}
        inp = st.get("input") or {}
        what = inp.get("command") or inp.get("path") or inp.get("pattern") or inp.get("filePath") or ""
        err = (st.get("error") or {}).get("message", "")
        print(f"  {fmt_ms(ts)} {j.get('name','?'):<9} {st.get('status','?'):<9} {short(what, 80)}" + (f"  !! {short(err, 70)}" if err else ""))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--days", type=float, default=7)
    ap.add_argument("--section", default=",".join(ALL), help="comma list of: " + ", ".join(ALL))
    ap.add_argument("--session", help="timeline of one session (id prefix)")
    ap.add_argument("--db", default=os.path.join(DATA, "opencode.db"))
    a = ap.parse_args()
    conn = connect(a.db)
    if a.session:
        return timeline(conn, a.session)
    since = int((time.time() - a.days * 86400) * 1000)
    sessions, calls = load(conn, since)
    want = [s.strip() for s in a.section.split(",")]
    fns = {"overview": lambda: overview(sessions, calls, a.days), "errors": lambda: errors(sessions, calls),
           "edits": lambda: edits(sessions, calls), "repeats": lambda: repeats(sessions, calls),
           "overlap": lambda: overlap(sessions, calls), "denied": lambda: denied(sessions, calls),
           "spinning": lambda: spinning(sessions, calls), "burners": lambda: burners(sessions, calls),
           "log": lambda: log_summary(a.days)}
    print(f"agent-audit: {len(sessions)} sessions, {len(calls)} tool calls since {fmt_ms(since)}")
    for s in want:
        if s in fns:
            fns[s]()
        else:
            print(f"unknown section: {s}")


if __name__ == "__main__":
    if hasattr(signal, "SIGPIPE"):
        signal.signal(signal.SIGPIPE, signal.SIG_DFL)  # `... | head` is fine
    main()
