"""One deterministic snapshot for a declared civil range and UTC cutoff."""
import calendar
import hashlib
import json
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from statistics import fmean, pstdev

from .pipeline import clock, normalize, validate

VERSION = "1.0"
TASKS = ["Study forecasting", "Weekly goal attainment", "Plan adherence",
         "Task duration estimation", "Habit completion", "Routine disruption detection",
         "Behavioral pattern discovery", "Experiment evaluation",
         "Recovery strategy evaluation", "Learning retention"]


def avg(values):
    return round(fmean(values), 4) if values else None


def ratio(n, d):
    return round(n / d, 4) if d else None


def regularity(values):
    if len(values) < 2:
        return None
    # Mean shortest successive clock difference, including across midnight.
    return avg([min(abs(a - b), 1440 - abs(a - b)) for a, b in zip(values, values[1:])])


def goals(rows, routines, end, start):
    output = {}
    for goal in rows:
        period, metric = goal["period"], goal["metric"]
        first = end
        if period == "WEEKLY":
            first -= timedelta(days=end.weekday())
        if period == "MONTHLY":
            first = end.replace(day=1)
        length = {"DAILY": 1, "WEEKLY": 7, "MONTHLY": calendar.monthrange(end.year, end.month)[1]}[period]
        days_left = length - 1 - (end - first).days
        field, scale = {"STUDY_HOURS": ("study", 60), "RUN_KM": ("runKm", 1),
                        "SLEEP_HOURS": ("sleep", 60), "WORKOUT_MINUTES": ("workoutMinutes", 1),
                        "HOBBY_DAYS": ("hobby", 1)}[metric]
        values = [r[field] / scale for d, r in routines.items()
                  if d >= first.isoformat() and r[field] is not None]
        progress = round(sum(values), 6) if values and first.isoformat() >= start else None
        remaining = max(0, goal["target"] - progress) if progress is not None else None
        output[period + "_" + metric] = dict(target=goal["target"], progress=progress,
            remaining=remaining, daysLeft=days_left, observedDays=len(values),
            pace=ratio(remaining, days_left) if remaining is not None else None,
            observedRate=avg(values))
    return output


def features(batch, rows):
    groups = defaultdict(list)
    for r in rows:
        groups[r["kind"]].append(r)
    end = batch.end
    start = date.fromisoformat(batch.start)
    days = (end - start).days + 1
    daily = {r["day"]: r for r in groups["routine"]}
    today = daily.get(end.isoformat(), {})
    study = {d: r["study"] for d, r in daily.items() if r["study"] is not None}
    workouts = [any(value > 0 for value in (r["exercise"], r["runKm"]) if value is not None)
                for r in daily.values()
                if r["exercise"] is not None or r["runKm"] is not None]
    subjects = defaultdict(int)
    for d, r in daily.items():
        if r["subjectKey"] and d in study:
            subjects[r["subjectKey"]] += study[d]
    plans = {p["day"]: p for p in groups["plan"]}
    plan = plans.get(end.isoformat(), {})
    tasks = plan.get("tasks", [])
    planned = plan.get("planned")
    actual = today.get("study")
    pairs = [(p["planned"], study[d]) for d, p in plans.items()
             if d in study and p["planned"] is not None]
    checks = {(c["habit"], c["day"]): c["state"] == "done" for c in groups["check"]}
    missing = 0
    for h in groups["habit"]:
        if h["paused"]:
            continue
        first = max(date.fromisoformat(h["day"]), start)
        span = (end - first).days + 1
        missing += sum((span + 6 - (w - first.isoweekday()) % 7) // 7 for w in h["weekdays"])
    active = {h["id"]: h["weekdays"] for h in groups["habit"] if not h["paused"]}
    missing -= sum(date.fromisoformat(d).isoweekday() % 7 in active.get(h, []) for h, d in checks)
    focus = groups["focus"]
    completed = [r["minutes"] for r in focus if r["state"] == "complete"]
    last = max(daily, default=None)
    observed_span = (end - date.fromisoformat(min(daily))).days + 1 if daily else 0
    f = dict(weekday=end.isoweekday(), weekend=end.weekday() >= 5,
             isoWeek=end.isocalendar().week, month=end.month,
             studyMinutes=actual, studyDays=len(study),
             studyStd=round(pstdev(study.values()), 4) if len(study) >= 2 else None,
             subjects=dict(subjects) or None, plannedMinutes=planned, actualMinutes=actual,
             planRatio=ratio(actual, planned) if actual is not None else None,
             planDelta=actual - planned if None not in (actual, planned) else None,
             incomplete=sum(not t["done"] for t in tasks) if tasks else None,
             checkedRate=avg([t["done"] for t in tasks]),
             matchedPlans=len(pairs), planMAE=avg([abs(a - b) for a, b in pairs]),
             habitRate=avg(list(checks.values())), habitChecks=len(checks),
             habitMissing=missing if active else None,
             habitCheckDays=len({d for _, d in checks}),
             completedSessions=len(completed) if focus else None,
             focusMinutes=sum(completed) if focus else None, focusMean=avg(completed),
             cancelled=sum(r["state"] == "cancelled" for r in focus) if focus else None,
             sleepMinutes=today.get("sleep"), exerciseMinutes=today.get("exercise"),
             exerciseRate=avg(workouts),
             bedtimeShift=regularity([clock(r["bedtime"]) for r in daily.values() if r["bedtime"]]),
             wakeShift=regularity([clock(r["wake"]) for r in daily.values() if r["wake"]]),
             goals=goals(groups["goal"], daily, end, batch.start) or None,
             observationCount=len(daily), missingDays=days - len(daily),
             coverage=ratio(len(daily), days),
             freshness=(end - date.fromisoformat(last)).days if last else None,
             studyCoverage=ratio(len(study), observed_span),
             pairedDays=sum(d in study and r["sleep"] is not None for d, r in daily.items()))
    for n in (7, 14, 30):
        lower = (end - timedelta(days=n - 1)).isoformat()
        values = [v for d, v in study.items() if d >= lower]
        f[f"studyMean{n}"] = avg(values)
        f[f"studyCount{n}"] = len(values)
    f["availableFeatures"] = sum(v is not None for v in f.values())
    return f


def quality(batch, rows, f, issues):
    days = [r["day"] for r in rows if r["kind"] == "routine"]
    study = [date.fromisoformat(r["day"]) for r in rows
             if r["kind"] == "routine" and r["study"] is not None]
    labels = sum((b - a).days == 1 for a, b in zip(study, study[1:]))
    categories = sorted({r["kind"] for r in rows} | {k for k in ("study", "sleep", "exercise")
                        if any(r.get(k) is not None for r in rows)})
    status = "invalid" if any(i["severity"] == "error" for i in issues) else (
        "review" if any(i["severity"] == "warning" for i in issues) else "valid")
    candidate = (status == "valid" and batch.source == "user-entered" and labels >= 42
                 and (f["studyCoverage"] or 0) >= .8 and (f["studyStd"] or 0) > 0
                 and len({d.isocalendar()[:2] for d in study}) >= 8
                 and (batch.end - study[-1]).days <= 7)
    tasks = []
    for name, n, minimum, need in zip(TASKS,
            [labels, 0, f["matchedPlans"], 0, f["habitChecks"], len(study), f["pairedDays"], 0, 0, 0],
            [7, 0, 3, 0, 7, 14, 7, 0, 0, 0],
            ["adjacent study days, coverage, recency and variation",
             "timestamped weekly targets and final outcomes", "frozen plans and matched study",
             "task-linked elapsed time", "dated schedules and checks", "reviewed disruption labels",
             "paired sleep and study observations", "assigned interventions and outcomes",
             "recovery decisions and outcomes", "delayed recall scores"]):
        state = "BLOCKED"
        if minimum and status != "invalid":
            if not n and not rows:
                state = "NO DATA"
            elif n < minimum:
                state = "INSUFFICIENT DATA"
            elif name == TASKS[0] and candidate:
                state = "CANDIDATE FOR BASELINE EVALUATION"
            else:
                state = "DESCRIPTIVE ANALYTICS AVAILABLE"
        tasks.append(dict(task=name, status=state, support=n, need=need))
    return dict(status=status, categories=categories, first=min(days, default=None),
                last=max(days, default=None), labels=labels, tasks=tasks,
                featureCount=len(f) - 1, accepted=len(rows))


def compute(batch, operation="build"):
    valid, issues = validate(batch)
    rows = normalize(valid)
    if operation == "profile":
        from .twin import screen
        rows = screen(batch, rows, issues)
    core = dict(schemaVersion="1", featureVersion=VERSION, source=batch.source,
                owner=batch.owner, start=batch.start, end=batch.end.isoformat(),
                asOf=batch.asOf, zone=batch.zone)
    digest = hashlib.sha256(json.dumps([core, rows], sort_keys=True).encode()).hexdigest()
    result = dict(**core, computationId=digest, issues=issues,
                  status="invalid" if any(i["severity"] == "error" for i in issues) else "ok",
                  accepted=len(rows))
    if operation == "validate":
        return result
    f = features(batch, rows)
    q = quality(batch, rows, f, issues)
    result.update(quality=q, evidence=dict(kind="deterministic", sources=[r["id"] for r in rows],
                  observed=len([r for r in rows if r["kind"] in ("routine", "check", "focus")]),
                  computedAt=datetime.now(timezone.utc).isoformat(),
                  missing=f["missingDays"], freshness=f["freshness"], quality=q["status"]))
    if operation in ("build", "profile"):
        result["features"] = f
    if operation == "profile":
        from .twin import profile
        result["twin"] = profile(batch, rows, result)
    return result
