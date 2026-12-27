"""Phase 7. Pure whole-task scheduling on a bounded UTC horizon."""
from time import perf_counter
from datetime import date
from typing import Annotated, Literal

from pydantic import Field, model_validator
from .contracts import Contract, Day, Id, Minutes

VERSION = "7.0"
Index = Annotated[int, Field(ge=0, le=6)]
Category = Literal["study", "exercise", "personal", "break"]


class Interval(Contract):
    start: Minutes
    end: Minutes


class Window(Contract):
    start: Minutes
    end: Minutes
    available: Minutes
    rest: Minutes
    personal: Minutes
    fixed: int = Field(ge=0, le=2880)
    reserved: int = Field(ge=0, le=5760)
    busy: list[Interval] = Field(max_length=12)
    slots: int = Field(ge=0, le=16)
    room: Minutes


class Task(Contract):
    id: Id
    kind: Category
    minutes: int = Field(ge=1, le=480)
    priority: int = Field(ge=1, le=5)
    required: bool
    original: Index | None
    earliest: int = Field(ge=0, le=7)
    due: Index
    after: Id | None
    favorite: bool


class Event(Contract):
    kind: Literal["missed", "cancelled", "loss", "commitment", "overrun", "delay", "deadline", "priority"]
    origin: Literal["confirmed", "hypothetical", "incomplete"]
    task: Id | None
    value: Minutes


class Problem(Contract):
    version: Literal["7.0"]
    owner: Id
    revision: Id
    source: Literal["synthetic", "user-entered"]
    start: Day
    mode: Literal["duration", "clock"]
    days: list[Window] = Field(min_length=1, max_length=7)
    tasks: list[Task] = Field(max_length=50)
    event: Event | None
    target: int = Field(ge=0, le=10080)
    period: int = Field(ge=0, le=7)
    rate: float | None = Field(ge=0, le=100)
    preference: Literal["early", "late", "either"]

    @model_validator(mode="after")
    def aligned(self):
        date.fromisoformat(self.start)
        ids = {t.id for t in self.tasks}
        if len(ids) != len(self.tasks) or self.period > len(self.days):
            raise ValueError("invalid task set or goal period")
        for t in self.tasks:
            if (t.after and t.after not in ids or t.due >= len(self.days)
                    or t.original is not None and t.original >= len(self.days)):
                raise ValueError("invalid reference")
        if self.event and self.event.task and self.event.task not in ids:
            raise ValueError("invalid disruption reference")
        return self


def capacity(d):
    return (min(d.available, d.end-d.start) - d.rest - d.personal - d.reserved
            - d.fixed - sum(i.end-i.start for i in d.busy))


def conflicts(p):
    issues = []
    for i, d in enumerate(p.days):
        cursor = d.start
        for block in sorted(d.busy, key=lambda x: x.start):
            if block.start < cursor or block.end <= block.start or block.end > d.end:
                issues.append(f"Day {i+1} · overlapping or out-of-window fixed commitments")
            cursor = block.end
        if d.start > d.end or capacity(d) < 0:
            issues.append(f"Day {i+1} · reserves exceed available time")
    by_id = {t.id: t for t in p.tasks}
    for t in p.tasks:
        seen = set()
        cur = t
        while cur.after:
            if cur.id in seen:
                return issues + ["Circular dependencies"]
            seen.add(cur.id)
            cur = by_id[cur.after]
        if t.required and t.earliest > t.due:
            issues.append(f"{t.id} · required deadline before availability")
    for i in range(len(p.days)):
        total = sum(t.minutes for t in p.tasks if t.required and t.due <= i)
        if total > sum(min(capacity(d), d.room) for d in p.days[:i+1]):
            issues.append(f"Day {i+1} · required work exceeds capacity by deadline")
    return list(dict.fromkeys(issues))


def validate(p, rows):
    """Independent audit over the entire returned schedule, with no placement state."""
    errors = conflicts(p)
    by_id = {t.id: t for t in p.tasks}
    seen = {}
    used = [0] * len(p.days)
    count = used.copy()
    occupied = [[(b.start, b.end) for b in d.busy] for d in p.days]
    for row in rows:
        key, i, at = row["id"], row["day"], row["at"]
        t = by_id.get(key)
        if t is None or key in seen or row["minutes"] != t.minutes:
            errors.append("Unknown, repeated or altered task")
            continue
        if not t.earliest <= i <= t.due:
            errors.append("Release or deadline violation")
            continue
        d = p.days[i]
        if t.after:
            prev = seen.get(t.after)
            if (not prev or prev["day"] > i or
                    prev["day"] == i and at is not None and prev["at"] is not None
                    and prev["at"]+prev["minutes"] > at):
                errors.append("Missing or late dependency")
        if p.mode == "clock":
            if at is None or at < d.start or at+t.minutes > d.end:
                errors.append("Invalid scheduled time")
            else:
                occupied[i].append((at, at+t.minutes))
        elif at is not None:
            errors.append("Unexpected clock placement")
        seen[key] = row
        used[i] += t.minutes
        count[i] += 1
    for i, d in enumerate(p.days):
        if used[i] > min(capacity(d), d.room) or count[i] > d.slots:
            errors.append("Capacity or protected time exceeded")
        intervals = sorted(occupied[i])
        if any(a[1] > b[0] for a, b in zip(intervals, intervals[1:])):
            errors.append("Overlapping intervals")
    if any(t.required and t.id not in seen for t in p.tasks):
        errors.append("Required task missing")
    return list(dict.fromkeys(errors))


def order(p, strategy):
    left = {t.id: t for t in p.tasks}
    important = {t.id for t in p.tasks if t.required}
    for t in p.tasks:
        if t.required:
            while t.after:
                important.add(t.after)
                t = left[t.after]
    def rank(t):
        prefix = {
            "deadline": (t.due, -t.priority),
            "stable": (t.original is None, t.original or 0, -t.priority),
            "balanced": (-int(t.favorite), -t.priority, t.due),
            "priority": (-t.priority, t.due),
        }[strategy]
        return (t.id not in important, *prefix, t.minutes, t.id)
    while left:
        t = min((t for t in left.values() if t.after not in left), key=rank)
        del left[t.id]
        yield t


def metrics(p, rows):
    tasks = {t.id: t for t in p.tasks}
    chosen = {r["id"]: r for r in rows}
    loads = [sum(r["minutes"] for r in rows if r["day"] == i) for i in range(len(p.days))]
    study = sum(r["minutes"] for r in rows
                if tasks[r["id"]].kind == "study" and r["day"] < p.period)
    return dict(priority=sum(tasks[k].priority for k in chosen),
                covered=sum(r["day"] <= tasks[r["id"]].due for r in rows),
                study=study, goal=min(study, p.target), assigned=sum(loads),
                changes=sum(t.original is not None and
                            chosen.get(t.id, {}).get("day") != t.original for t in p.tasks),
                favorites=sum(tasks[k].favorite for k in chosen),
                spread=max(loads)-min(loads),
                unused=[capacity(d)-n for d, n in zip(p.days, loads)])


def utility(m):
    return (m["priority"], m["goal"], m["covered"], -m["changes"],
            m["favorites"], m["assigned"], -m["spread"])


def search(p, strategy, exact=False, seconds=0.08, node_limit=12000):
    """Fixed topological order. Exhaustive only for small duration allocations."""
    ordered = list(order(p, strategy))
    slots = [d.slots for d in p.days]
    free = [min(capacity(d), d.room) for d in p.days]
    rows, picked = [], {}
    busy = [[(x.start, x.end) for x in d.busy] for d in p.days]
    until = perf_counter() + seconds
    best = best_score = None
    nodes = 0

    def visit(k):
        nonlocal best, best_score, nodes
        nodes += 1
        if exact and (nodes > node_limit or perf_counter() >= until):
            raise TimeoutError
        if k == len(ordered):
            score = utility(metrics(p, rows))
            if best_score is None or score > best_score:
                best, best_score = rows.copy(), score
            return
        t = ordered[k]
        prev = picked.get(t.after)
        options = []
        if not t.after or prev:
            for i in range(max(t.earliest, prev["day"] if prev else 0), t.due+1):
                if free[i] < t.minutes or slots[i] == 0:
                    continue
                d = p.days[i]
                at = None
                if p.mode == "clock":
                    start = max(d.start, prev["at"]+prev["minutes"] if prev and prev["day"] == i else 0)
                    gaps = []
                    for a, b in sorted(busy[i])+[(d.end, d.end)]:
                        if a-start >= t.minutes:
                            gaps.append((start, a-t.minutes))
                        start = max(start, b)
                    if not gaps:
                        continue
                    at = gaps[-1][1] if p.preference == "late" else gaps[0][0]
                rank = i
                if strategy == "stable":
                    rank = (i != t.original, i)
                elif strategy == "balanced":
                    rank = (t.kind == "study" and i >= p.period, -free[i], i)
                options.append((rank, i, at))
        for _, i, at in sorted(options):
            row = dict(id=t.id, day=i, at=at, minutes=t.minutes)
            picked[t.id] = row
            rows.append(row)
            slots[i] -= 1
            free[i] -= t.minutes
            if at is not None:
                busy[i].append((at, at+t.minutes))
            visit(k+1)
            if at is not None:
                busy[i].pop()
            free[i] += t.minutes
            slots[i] += 1
            rows.pop()
            del picked[t.id]
            if not exact:
                return
        if not t.required:
            visit(k+1)
    try:
        visit(0)
    except TimeoutError:
        return best, "FEASIBLE" if best is not None else "UNKNOWN", True
    status = ("OPTIMAL" if exact else "FEASIBLE") if best is not None else (
        "INFEASIBLE" if exact else "UNKNOWN")
    return best, status, False


def generate(p):
    issues = conflicts(p)
    results = []
    attempts = []
    if not issues:
        methods = ["priority", "deadline", "stable", "balanced"]
        if p.mode == "duration" and len(p.tasks) <= 8:
            methods.append("search")
        for method in methods:
            rows, status, limit = search(p, method if method != "search" else "priority",
                                         exact=method == "search")
            attempts.append(dict(strategy=method, status=status, limited=limit))
            if rows is None:
                continue
            errors = validate(p, rows)
            if errors:
                raise ValueError("invalid candidate")
            chosen = {r["id"] for r in rows}
            results.append(dict(strategy=method, rows=rows, metrics=metrics(p, rows),
                                deferred=[t.id for t in p.tasks if t.id not in chosen]))
    status = ("FEASIBLE" if results else "INFEASIBLE" if issues or any(
        a["status"] == "INFEASIBLE" for a in attempts) else "UNKNOWN")
    if not results and not issues:
        issues.append("No allocation fits required tasks, releases and deadlines" if status == "INFEASIBLE"
                      else "No verified placement found within search limits. Check required tasks and windows.")
    return dict(version=VERSION, owner=p.owner, source=p.source, revision=p.revision,
                attempts=attempts, status=status, issues=issues, candidates=results)
