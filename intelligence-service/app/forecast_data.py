"""Point-in-time projections and walk-forward study baselines. UTC only."""
from bisect import insort
from dataclasses import dataclass
from datetime import date, timedelta
from math import ceil, sqrt
from statistics import fmean, median

from .features import VERSION
from .pipeline import normalize, validate
from .twin import screen

DAY = timedelta(days=1)
DATASET = "study-5.0"
METHODS = ("mean", "median", "rolling", "weekday")
HORIZONS = (1, 2, 3)


def records(batch):
    if batch.zone != "UTC" or batch.source == "imported":
        raise ValueError("unsupported projection")
    valid, issues = validate(batch)
    if any(i["severity"] == "error" for i in issues):
        raise ValueError("invalid sources")
    return screen(batch, normalize(valid), issues)


def study_rows(rows):
    return {date.fromisoformat(r["day"]): r for r in rows
            if r["kind"] == "routine" and r["study"] is not None}


def clamp(x, limit=1440):
    return round(min(limit, max(0., x)), 2)


@dataclass(frozen=True)
class Example:
    owner: str
    source: str
    cutoff: date
    target: date
    horizon: int
    x: tuple
    baselines: dict
    refs: tuple
    actual: float | None
    label_known: date | None
    label_id: str | None
    version: str = DATASET
    features: str = VERSION


def daily(batch, days, horizons=HORIZONS):
    """Insert only versions available by origin. Never shift a missing date."""
    if any(h not in HORIZONS for h in horizons):
        raise ValueError("unsupported horizon")
    arrivals = sorted((max(d, date.fromisoformat(r["knownAt"][:10])), d)
                      for d, r in days.items())
    known, values, refs = {}, [], []
    weekdays = [[] for _ in range(7)]
    idx = 0
    origin = date.fromisoformat(batch.start)
    while origin <= batch.end:
        while idx < len(arrivals) and arrivals[idx][0] <= origin:
            _, d = arrivals[idx]
            v = days[d]["study"]
            known[d] = v
            weekdays[d.weekday()].append(v)
            insort(values, v)
            refs.append(days[d]["id"])
            idx += 1
        recent = [known.get(origin-i*DAY) for i in range(28)]
        month = [v for v in recent if v is not None]
        week = [v for v in recent[:7] if v is not None]
        if len(month) >= 14 and any(v is not None for v in recent[:3]):
            ids = tuple(refs)
            mu, md, rolling = fmean(values), median(values), fmean(month)
            for h in horizons:
                target = origin + DAY*h
                dow = target.weekday()
                peers = weekdays[dow]
                seasonal = fmean(peers) if len(peers) >= 3 else rolling
                features = (fmean(week), rolling, seasonal, week[0], len(month),
                            *(int(dow == i) for i in range(7)))
                label = days.get(target)
                yield Example(batch.owner, batch.source, origin, target, h, features,
                              dict(zip(METHODS, map(clamp, (mu, md, rolling, seasonal)))), ids,
                              label["study"] if label else None,
                              max(target, date.fromisoformat(label["knownAt"][:10])) if label else None,
                              label["id"] if label else None)
        origin += DAY


def weekly(batch, days):
    """Disjoint weekly outcome blocks at the same weekday as this issue."""
    origin = batch.end
    while origin >= date.fromisoformat(batch.start):
        monday = origin - origin.weekday()*DAY if origin.weekday() < 6 else origin + DAY
        prefix = (origin - monday).days + 1
        def block(start, size):
            dates = [start + i*DAY for i in range(size)]
            if all(d in days and days[d]["knownAt"][:10] <= origin.isoformat() for d in dates):
                return dates
        front = block(monday, prefix)
        weeks = [w for i in range(1, 53) if (w := block(monday-i*7*DAY, 7))]
        if front is not None and len(weeks) >= 3:
            observed = sum(days[d]["study"] for d in front)
            suffix = [sum(days[d]["study"] for d in w[prefix:]) for w in weeks]
            target = monday + 6*DAY
            rest = [origin + i*DAY for i in range(1, 8-prefix)]
            complete = all(d in days for d in rest)
            actual = observed + sum(days[d]["study"] for d in rest) if complete else None
            yield dict(origin=origin, target=target, observed=observed, n=len(weeks),
                       historical=clamp(observed+fmean(suffix), 10080),
                       recent=clamp(observed+fmean(suffix[:4]), 10080), actual=actual,
                       known=max([target]+[date.fromisoformat(days[d]["knownAt"][:10]) for d in rest])
                       if complete else None)
        origin -= DAY*7


def errors(pairs):
    diff = [abs(y-p) for y, p in pairs]
    if not diff:
        return None
    return dict(n=len(diff), mae=round(fmean(diff), 3),
                rmse=round(sqrt(fmean(v*v for v in diff)), 3), median=round(median(diff), 3))


def radius(pairs):
    if len(pairs) < 20:
        return None
    return sorted(abs(y-p) for y, p in pairs)[ceil(.9*(len(pairs)+1))-1]


def interval(pairs, point, low=0, high=1440, gap=0):
    """Calibrate then assess on later errors. No extrapolated coverage guarantee."""
    if len(pairs) < 40+gap:
        return None
    split = (len(pairs)-gap)//2
    width = radius(pairs[:split])
    later = pairs[split+gap:]
    coverage = fmean(abs(y-p) <= width for y, p in later)
    return dict(lower=clamp(max(low, point-width), high), upper=clamp(point+width, high),
                coverage=round(coverage, 4), n=len(later),
                width=round(fmean(min(high, p+width)-max(0, p-width) for _, p in later), 2))
