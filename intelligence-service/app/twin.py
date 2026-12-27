"""Descriptive profile over Phase 3's validated, sorted and normalized rows."""
from collections import defaultdict
from datetime import date, timedelta
from statistics import median, pstdev

from .features import avg

VERSION = "4.0.0"
DAY = timedelta(days=1)
GOAL_FIELDS = {"STUDY_HOURS": ("study", 60, "h"), "SLEEP_HOURS": ("sleep", 60, "h"),
               "RUN_KM": ("runKm", 1, "km"), "WORKOUT_MINUTES": ("workoutMinutes", 1, "min"),
               "HOBBY_DAYS": ("hobby", 1, "days")}


def screen(batch, rows, issues):
    # Quarantine only the disputed measures. Never mutate the input or relax validation.
    warnings = {batch.rows[i["index"]]["id"] for i in issues if i["severity"] == "warning"}
    clean = []
    for r in rows:
        if r["id"] in warnings:
            if r["kind"] == "routine":
                r = dict(r, sleep=None, bedtime=None, wake=None)
            elif r["kind"] == "plan":
                r = dict(r, planned=None)
        clean.append(r)
    return clean


def deviation(values):
    return pstdev(values) if len(values) >= 2 else None


def longest(checks):
    best = run = 0
    last = None
    for c in checks:
        day = date.fromisoformat(c["day"])
        run = (run+1 if last and day == last+DAY else 1) if c["state"] == "done" else 0
        best, last = max(best, run), day
    return best


def goal_metrics(add, revisions, daily, batch, f):
    """Retrospective attainment only for fully measured, stable calendar periods."""
    by_key = defaultdict(list)
    for g in revisions:
        by_key[g["period"]+"_"+g["metric"]].append(g)
    for key, history in by_key.items():
        g = history[-1]
        current = f["goals"][key]
        field, scale, unit = GOAL_FIELDS[g["metric"]]
        label = key.replace("_", " ").lower().capitalize()
        period = g["period"]
        first = batch.end
        if period == "WEEKLY":
            first -= DAY*first.weekday()
        elif period == "MONTHLY":
            first = first.replace(day=1)
        measured = [r for d, r in daily.items() if d >= first.isoformat() and r[field] is not None]
        base = "goal."+key+"."
        for suffix, title, value, u in (
                ("progress", "recorded", current["progress"], unit),
                ("remaining", "remaining", current["remaining"], unit),
                ("rate", "per measured day", current["observedRate"], unit),
                ("variation", "daily spread", deviation([r[field]/scale for r in measured]), unit)):
            add("goals", base+suffix, label+" · "+title, value, u, measured,
                "Current calendar period through cutoff. Target "+str(g["target"])+" "+unit+
                ". Unlogged dates are unknown. Spread is population SD.", extra=[g],
                span=(batch.end-first).days+1)
        prior, sources, target_index = [], [], -1
        cursor = date.fromisoformat(batch.start)
        while cursor < first:
            if period == "MONTHLY":
                until = (cursor.replace(day=1)+DAY*32).replace(day=1)
                full = cursor.day == 1
            elif period == "WEEKLY":
                until, full = cursor+DAY*(7-cursor.weekday()), cursor.weekday() == 0
            else:
                until, full = cursor+DAY, True
            while target_index+1 < len(history) and history[target_index+1]["day"] <= cursor.isoformat():
                target_index += 1
            if (full and target_index >= 0 and
                    (target_index+1 == len(history) or history[target_index+1]["day"] >= until.isoformat())):
                records = [daily.get((cursor+DAY*i).isoformat()) for i in range((until-cursor).days)]
                if all(r and r[field] is not None for r in records):
                    target = history[target_index]
                    prior.append(sum(r[field] for r in records)/scale >= target["target"])
                    sources.extend([target, *records])
            cursor = until
        add("goals", base+"history", label+" · prior targets met", avg(prior), "%",
            sources, "Fully measured, closed periods with one effective target. Current revisions only.",
            count=len(prior))


def dimensions(batch, rows, f):
    groups = defaultdict(list)
    for i, row in enumerate(rows):
        groups[row["kind"]].append(dict(row, ref=i))
    daily = {r["day"]: r for r in groups["routine"]}
    days = (batch.end-date.fromisoformat(batch.start)).days+1
    metrics = []

    def add(dim, key, label, value, unit, sources, method, *, count=None, extra=(), span=None):
        n = len(sources) if count is None else count
        seen = sorted({r["day"] for r in sources if batch.start <= r["day"] <= batch.end.isoformat()
                       and r["kind"] not in ("goal", "habit")})
        value = None if value is None else round(float(value)*(100 if unit == "%" else 1), 2)
        metrics.append(dict(dimension=dim, id=key, label=label, value=value, unit=unit, n=n,
                            days=len(seen), span=span or days, latest=seen[-1] if seen else None,
                            refs=sorted({r["ref"] for r in [*sources, *extra]}), method=method,
                            state="available" if value is not None else "insufficient" if n else "empty"))

    def distribution(dim, key, label, records, field):
        values = [r[field] for r in records]
        for suffix, name, v in [("mean", "Mean", avg(values)),
                                ("median", "Median", median(values) if values else None),
                                ("spread", "Spread", deviation(values))]:
            add(dim, key+"."+suffix, name+" "+label, v, "min", records,
                name+" of measured values including zero. Spread uses population SD with at least two values.")

    study = [r for r in daily.values() if r["study"] is not None]
    distribution("study", "study", "study time", study, "study")
    add("study", "study.active", "Days with study", avg([r["study"] > 0 for r in study]), "%",
        study, "Positive minutes among dates with a recorded duration.")
    for window in (7, 14, 30):
        lower = (batch.end-DAY*(window-1)).isoformat()
        add("study", "study.mean"+str(window), str(window)+"-day mean", f["studyMean"+str(window)], "min",
            [r for r in study if r["day"] >= lower], "Trailing calendar window within selection. Missing days omitted.",
            span=min(days, window))
    subjects = defaultdict(list)
    for r in study:
        if r["subjectKey"]:
            subjects[r["subjectKey"]].append(r)
    for i, (subject, obs) in enumerate(sorted(subjects.items())):
        add("study", "subject."+subject, "Subject "+str(i+1), f["subjects"][subject], "min", obs,
            "Total by keyed subject. Names stay outside the worker.")

    plans = [r for r in groups["plan"] if r["planned"] is not None]
    distribution("planning", "plan", "planned study", plans, "planned")
    matched = [p for p in plans if daily.get(p["day"], {}).get("study") is not None]
    actual = [daily[p["day"]] for p in matched]
    delta = [r["study"]-p["planned"] for r, p in zip(actual, matched)]
    for key, name, value in [("actual", "Actual on planned days", avg([r["study"] for r in actual])),
                             ("delta", "Actual minus planned", avg(delta)),
                             ("mae", "Mean absolute gap", f["planMAE"])]:
        add("planning", "plan."+key, name, value, "min", matched,
            "Mean over dates with both planned and recorded study. Plans are editable.", extra=actual)
    eligible = [p for p in matched if p["planned"] > 0]
    met = [daily[p["day"]]["study"] >= p["planned"] for p in eligible]
    add("planning", "plan.met", "Study targets met", avg(met), "%", eligible,
        "Share of matched positive plans reached or exceeded.", extra=[daily[p["day"]] for p in eligible])
    add("planning", "plan.task", "Task duration accuracy", None, "min", [],
        "Individual planned tasks have no linked elapsed-time records.")

    checks = groups["check"]
    add("habits", "habit.rate", "Checks marked done", f["habitRate"], "%", checks,
        "Completed checks divided by explicit done and missed checks.")
    add("habits", "habit.missing", "Unrecorded scheduled checks", f["habitMissing"], "checks", checks,
        "Estimated from today's active schedules. Earlier schedule changes are unknown.", extra=groups["habit"])
    per_habit = defaultdict(list)
    for c in checks:
        per_habit[c["habit"]].append(c)
    for i, h in enumerate(groups["habit"]):
        obs = per_habit[h["id"]]
        for suffix, title, v, unit in [
                ("done", "done", avg([c["state"] == "done" for c in obs]), "%"),
                ("run", "longest recorded run", longest(obs) if obs else None, "days")]:
            add("habits", "habit."+h["id"]+"."+suffix, f"Habit {i+1} · {title}", v, unit, obs,
                "Explicit checks only. Runs require consecutive calendar dates marked done.", extra=[h])
    sessions = groups["focus"]
    finished = [s for s in sessions if s["state"] in ("complete", "cancelled")]
    complete = [s for s in finished if s["state"] == "complete"]
    for key, title, val, unit, obs in [
            ("completed", "Completed sessions", f["completedSessions"] if finished else None, "sessions", finished),
            ("cancelled", "Cancelled sessions", f["cancelled"] if finished else None, "sessions", finished),
            ("rate", "Session completion", avg([s["state"] == "complete" for s in finished]), "%", finished),
            ("total", "Completed focus time", f["focusMinutes"] if finished else None, "min", finished),
            ("median", "Typical completed session", median([r["minutes"] for r in complete]) if complete else None, "min", complete)]:
        add("focus", "focus."+key, title, val, unit, obs,
            "Scheduled minutes of completed sessions. Rates use only completed or cancelled sessions.")
    for field in ("sleep", "exercise"):
        distribution(field, field, field+" duration", [r for r in daily.values() if r[field] is not None], field)
    for field, label in (("bedtime", "Bedtime"), ("wake", "Wake time")):
        add("sleep", "sleep."+field, label+" shift", f[field+"Shift"], "min",
            [r for r in daily.values() if r[field]], "Mean shortest clock difference across successive recorded times. Gaps possible.")
    add("exercise", "exercise.rate", "Days with exercise", f["exerciseRate"], "%",
        [r for r in daily.values() if r["exercise"] is not None or r["runKm"] is not None],
        "Positive run distance or duration, or workout duration, among dates with an activity measure.")
    goal_metrics(add, groups["goal"], daily, batch, f)
    if not groups["goal"]:
        add("goals", "goal.none", "Goal progress", None, "targets", [], "No effective target in this range.")
    add("recovery", "return", "Return after interruption", None, "days", [],
        "No verified interruption and return labels. A missing entry cannot establish either event.")
    return metrics, groups


def profile(batch, rows, result):
    from .patterns import discover, prioritize
    metrics, groups = dimensions(batch, rows, result["features"])
    findings, trend, weekdays = discover(batch, groups)
    insights = prioritize(findings, groups, result)
    latest = max((r["day"] for r in rows if r["kind"] in ("routine", "check", "focus")), default=None)
    state = ("invalid" if result["status"] == "invalid" else "empty" if not rows else
             "stale" if latest and (batch.end-date.fromisoformat(latest)).days > 7 else
             "available" if any(m["n"] and m["state"] == "available" for m in metrics) else "insufficient")
    return dict(version=VERSION, state=state, latest=latest, metrics=metrics,
                sources=[dict(day=r["day"], kind=r["kind"]) for r in rows],
                findings=insights, trend=trend, weekdays=weekdays)
