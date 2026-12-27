"""Cut off by knowledge time before grouping duplicates or joining observations."""
from collections import Counter
from datetime import date, datetime
from hashlib import sha256
from math import floor

from pydantic import ValidationError

from .contracts import Batch, Check, Focus, Goal, Habit, Plan, Routine, row_adapter

REMEDY = {
    "ownership": "Verify the owner at the source.",
    "source": "Separate the source populations.",
    "schema": "Check required fields, categories, numeric bounds and units.",
    "date": "Use a valid civil date and UTC capture instant.",
    "interval": "Reconcile clocks and duration totals.",
    "duplicate": "Resolve conflicting keys before retrying.",
    "reference": "Check the parent and its effective date.",
    "future": "Check the cutoff and occurrence date.",
    "timezone": "Confirm a single IANA time zone.",
    "window": "Choose a range containing this record.",
    "alignment": "Review plan totals and task durations.",
}


def minutes(hours):
    return None if hours is None else floor(hours * 60 + 0.5)


def study(r):
    h, m = r.studyHours, r.studyMinutes
    if h is None:
        return m
    if m is None or abs(h - m / 60) < .01:
        return minutes(h)
    return m if m >= 60 else minutes(h) + m


def sleep(r):
    if r.sleepHours is not None:
        return minutes(r.sleepHours)
    if r.nightHours is not None and r.napHours is not None:
        return minutes(r.nightHours + r.napHours)
    return None


def clock(value):
    h, m = map(int, value.split(":"))
    return h * 60 + m


def key(r):
    if isinstance(r, Check):
        return r.kind, r.day, r.habit
    if isinstance(r, Goal):
        return r.kind, r.day, r.period, r.metric
    if isinstance(r, (Habit, Focus)):
        return r.kind, r.id
    return r.kind, r.day


def validate(batch: Batch):
    issues, candidates = [], []
    cutoff, end = datetime.fromisoformat(batch.asOf), batch.end.isoformat()

    def issue(index, category, reason, level="error"):
        ref = str(batch.rows[index].get("id", index))
        issues.append(dict(sourceId=sha256(ref.encode()).hexdigest()[:16], index=index,
                           category=category, severity=level, reason=reason,
                           remediation=REMEDY[category]))

    for i, raw in enumerate(batch.rows):
        try:
            r = row_adapter.validate_python(raw)
        except ValidationError:
            issue(i, "schema", "Record does not match its versioned contract.")
            continue
        if r.owner != batch.owner:
            issue(i, "ownership", "Owner mismatch.")
            continue
        if r.source != batch.source:
            issue(i, "source", "Source mismatch.")
            continue
        if r.zone != batch.zone:
            issue(i, "timezone", "Zone mismatch.")
            continue
        try:
            date.fromisoformat(r.day)
            known = datetime.fromisoformat(r.knownAt)
        except ValueError:
            issue(i, "date", "Invalid date or timestamp.")
            continue
        if known > cutoff:
            issue(i, "future", "Version unavailable at cutoff.", "excluded")
            continue
        if r.day > end:
            planned = isinstance(r, (Plan, Habit, Goal)) or r.kind == "availability"
            issue(i, "future", "Future schedule." if planned else "Future observation.",
                  "excluded" if planned else "error")
            continue
        if r.day < batch.start and r.kind not in ("habit", "goal", "preference"):
            issue(i, "window", "Before selected range.", "excluded")
            continue
        if isinstance(r, Routine):
            if r.status == "PLANNED":
                issue(i, "alignment", "Planned row is not an observation.", "excluded")
                continue
            if ((study(r) or 0) > 1440 or (sleep(r) or 0) > 1440
                    or (r.nightHours or 0) + (r.napHours or 0) > 24
                    or (r.workoutMinutes or 0) + (r.runMinutes or 0) > 1440):
                issue(i, "interval", "Duration exceeds one day.")
                continue
            if (r.bedtime and r.wake and (r.bedtime == r.wake or
                    (r.nightHours is not None and
                     abs((clock(r.wake) - clock(r.bedtime)) % 1440 - minutes(r.nightHours)) > 1))):
                issue(i, "interval", "Night clocks are ambiguous or disagree with hours.", "warning")
            if (None not in (r.sleepHours, r.nightHours, r.napHours)
                    and abs(minutes(r.sleepHours) - minutes(r.nightHours + r.napHours)) > 1):
                issue(i, "interval", "Sleep components disagree with total.", "warning")
        if isinstance(r, Plan):
            if sum(t.minutes for t in r.tasks) > 1440:
                issue(i, "interval", "Tasks exceed one day.")
                continue
            if r.tasks and r.studyHours is not None and minutes(r.studyHours) != sum(
                    t.minutes for t in r.tasks if t.category == "study"):
                issue(i, "alignment", "Planned study differs from study blocks.", "warning")
        if isinstance(r, Habit) and len(set(r.weekdays)) != len(r.weekdays):
            issue(i, "duplicate", "Repeated weekday.")
            continue
        candidates.append((i, r))

    ids = Counter(r.id for _, r in candidates)
    keys = Counter(key(r) for _, r in candidates)
    unique = []
    for i, r in candidates:
        if ids[r.id] > 1 or keys[key(r)] > 1:
            issue(i, "duplicate", "Multiple versions or duplicate occurrence.")
        else:
            unique.append((i, r))
    habits = {r.id: r for _, r in unique if isinstance(r, Habit)}
    valid = []
    for i, r in unique:
        if isinstance(r, Check) and (r.habit not in habits or habits[r.habit].day > r.day):
            issue(i, "reference", "Missing or later habit.")
        else:
            valid.append(r)
    return sorted(valid, key=lambda r: (r.day, r.id)), issues


def normalize(valid):
    rows = []
    for r in valid:
        row = r.model_dump()
        if isinstance(r, Routine):
            row.update(study=study(r), sleep=sleep(r),
                       exercise=None if r.runMinutes is None and r.workoutMinutes is None
                       else (r.runMinutes or 0) + (r.workoutMinutes or 0))
        if isinstance(r, Plan):
            row["planned"] = minutes(r.studyHours)
            if row["planned"] is None and any(t.category == "study" for t in r.tasks):
                row["planned"] = sum(t.minutes for t in r.tasks if t.category == "study")
        rows.append(row)
    return rows
