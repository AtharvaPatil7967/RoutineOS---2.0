"""Deterministic synthetic inputs only."""
from datetime import date, timedelta
from app.contracts import Batch

END = date(2026, 1, 31)
CUTOFF = "2026-01-31T23:59:00Z"


def row(kind="routine", index=0, **fields):
    day = (END - timedelta(days=index)).isoformat()
    return dict(dict(kind=kind, id=kind+str(index), day=day, owner="fixture",
                     source="synthetic", knownAt=day+"T10:00:00Z", zone="UTC"), **fields)


def batch(n=0, **overrides):
    rows = [row(index=i, studyMinutes=(i*37) % 180, sleepHours=7+(i%3)/2,
                workoutMinutes=0 if i%2 else 30) for i in range(n)]
    return Batch(**dict(dict(schemaVersion="1", owner="fixture", source="synthetic",
                             zone="UTC", asOf=CUTOFF, start=(END-timedelta(days=max(29,n-1))).isoformat(),
                             rows=rows), **overrides))


def series(n=260, pattern="seasonal"):
    """Fixed families. No external files or app accounts."""
    from random import Random
    rng = Random(502)
    rows = []
    for i in range(n):
        d = END-timedelta(days=i)
        weekday = 135 if d.weekday()<5 else 45
        value = {"stable":90, "seasonal":weekday, "trend":30+(n-i)//3,
                 "missing":None if i%4==0 else weekday+rng.randrange(-20,21),
                 "noisy":rng.randint(0,240), "shift":40 if i < n//6 else 145+rng.randrange(-5,6)}[pattern]
        rows.append(row(index=i,studyMinutes=value))
    return batch(n,rows=rows)
