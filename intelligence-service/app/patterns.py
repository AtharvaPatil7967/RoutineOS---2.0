"""Fixed descriptive contrasts and exploratory associations. No hypothesis search."""
from collections import defaultdict
from datetime import date
from math import sqrt
from statistics import fmean, pstdev

from .features import avg
from .twin import DAY, VERSION


def ranks(values):
    # Average ranks for ties. Zero-based offsets cancel in the correlation.
    ordered = sorted(range(len(values)), key=values.__getitem__)
    start, out = 0, [0.0]*len(values)
    while start < len(values):
        stop = start+1
        while stop < len(values) and values[ordered[start]] == values[ordered[stop]]:
            stop += 1
        for i in ordered[start:stop]:
            out[i] = (start+stop-1)/2
        start = stop
    return out


def spearman(pairs):
    if len(pairs) < 2:
        return None
    x, y = [ranks(col) for col in zip(*pairs)]
    mid = (len(pairs)-1)/2
    den = sqrt(sum((v-mid)**2 for v in x)*sum((v-mid)**2 for v in y))
    if not den:
        return None
    return round(sum((a-mid)*(b-mid) for a, b in zip(x, y))/den, 4)


def discover(batch, groups):
    start, end = date.fromisoformat(batch.start), batch.end
    span = (end-start).days+1
    results = []
    daily = {r["day"]: r for r in groups["routine"]}
    study = {d: (r["study"], [r]) for d, r in daily.items() if r["study"] is not None}
    plans = {p["day"]: p for p in groups["plan"] if p["planned"] is not None and p["planned"] > 0}
    plan_met = {d: (int(study[d][0] >= p["planned"])*100, [p, daily[d]])
                for d, p in plans.items() if d in study}
    checks, sessions = defaultdict(list), defaultdict(list)
    for c in groups["check"]:
        checks[c["day"]].append(c)
    for s in groups["focus"]:
        if s["state"] in ("complete", "cancelled"):
            sessions[s["day"]].append(s)
    habits = {d: (100*fmean(c["state"] == "done" for c in obs), obs) for d, obs in checks.items()}
    focus = {d: (sum(s["state"] == "complete" for s in obs), obs) for d, obs in sessions.items()}

    def summary(data, label, possible, spread=False):
        values = [v for v, _ in data.values()]
        return dict(label=label, n=len(values), possible=possible,
                    value=(round(pstdev(values), 2) if len(values) >= 2 else None)
                    if spread else (round(fmean(values), 2) if values else None))

    def compare(key, dim, label, unit, left, right, names, sizes, threshold, spread=False):
        a, b = [summary(group, name, size, spread) for group, name, size in zip((left, right), names, sizes)]
        support = (4, 2) if key == "weekpart" else (5, 5)
        enough = all(g["n"] >= minimum and g["n"]*2 >= g["possible"]
                     for g, minimum in zip((a, b), support))
        effect = round(a["value"]-b["value"], 2) if enough else None
        category = "insufficient" if not enough else "difference" if abs(effect) >= threshold else "inconclusive"
        results.append(dict(id=key, dimension=dim, label=label, unit=unit,
            category=category, effect=effect, threshold=threshold, groups=[a, b], sensitivity=None,
            method=("Population SD" if spread else "Daily mean")+" difference, first group minus second.",
            limitation=("Requires "+str(support[0])+" and "+str(support[1])+
                        " recorded days and at least half of each group. Missing dates excluded. "+
                        ("Rates are daily percentages with equal day weights." if unit == "pp" else
                         "Observed dates may be selective.")),
            refs=sorted({r["ref"] for group in (left, right) for _, obs in group.values() for r in obs})))

    weekdays = []
    for i, label in enumerate(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]):
        group = {d: v for d, v in study.items() if date.fromisoformat(d).weekday() == i}
        weekdays.append(summary(group, label, (span+6-(i-start.weekday()) % 7)//7))
    left = {d: v for d, v in study.items() if date.fromisoformat(d).weekday() < 5}
    right = {d: v for d, v in study.items() if d not in left}
    n = sum(g["possible"] for g in weekdays[:5])
    compare("weekpart", "study", "Study time", "min", left, right, ["Weekdays", "Weekends"], [n, span-n], 15)
    # Equal weekday mix, excluding the possibly incomplete cutoff day.
    windows = [(end-DAY*7, end-DAY), (end-DAY*14, end-DAY*8)]
    for key, dim, name, unit, data, threshold in [
            ("study", "study", "Study time", "min", study, 15),
            ("variation", "study", "Study variability", "min", study, 10),
            ("planning", "planning", "Positive study targets met", "pp", plan_met, 10),
            ("habits", "habits", "Habit checks completed", "pp", habits, 10),
            ("focus", "focus", "Completed focus sessions", "sessions/day", focus, .5)]:
        parts = [{d: v for d, v in data.items() if lo.isoformat() <= d <= hi.isoformat()} for lo, hi in windows]
        compare(key, dim, name, unit, *parts, [f"{lo} to {hi}" for lo, hi in windows], [7, 7], threshold, key == "variation")

    def association(key, dim, label, pairs, method):
        # One pair per day. Rank coefficients and a chronological split guard.
        values = [pairs[d][:2] for d in sorted(pairs)]
        support = len(values)
        enough = support >= 20 and support*2 >= span
        effect = spearman(values) if enough else None
        halves = [spearman(values[:support//2]), spearman(values[support//2:])] if enough else None
        stable = effect is not None and abs(effect) >= .35 and all(
            v is not None and v*effect > 0 and abs(v) >= .15 for v in halves)
        category = "insufficient" if not enough else "association" if stable else "inconclusive"
        results.append(dict(id=key, dimension=dim, label=label, unit="ρ", category=category,
            effect=effect, threshold=.35, sensitivity=halves,
            groups=[dict(label="Paired days", n=support, possible=span, value=effect)],
            method="Spearman rank correlation with average ties. "+method,
            limitation=("A constant series has no rank correlation. " if enough and effect is None else "")+
                "Requires 20 pairs covering half the dates. Both chronological halves must agree. "
                "Five exploratory checks, shared routines, time trends and missing days can distort associations. No causation.",
            refs=sorted({r["ref"] for _, _, obs in pairs.values() for r in obs})))

    for field, label in [("sleep", "Sleep and study"), ("exercise", "Exercise and study")]:
        association(field+"Study", field, label,
                    {d: (daily[d][field], v, refs) for d, (v, refs) in study.items() if daily[d][field] is not None},
                    "Same-date recorded minutes for both measures.")
    association("planLoad", "planning", "Planned study and target attainment",
                {d: (plans[d]["planned"], v, refs) for d, (v, refs) in plan_met.items()},
                "Planned minutes versus target met. The outcome depends on the target itself.")
    association("focusLength", "focus", "Session length and completion",
                {d: (fmean(s["minutes"] for s in obs), fmean(s["state"] == "complete" for s in obs), obs)
                 for d, obs in sessions.items()}, "Mean scheduled minutes versus fraction completed among closed sessions.")
    association("habitStudy", "habits", "Habit checks and study days",
                {d: (v, int(study[d][0] > 0), [daily[d], *obs]) for d, (v, obs) in habits.items() if d in study},
                "Fraction of checks done versus positive study minutes on the same date.")

    trend = []
    for i in range(min(span, 30)-1, -1, -1):
        day = end-DAY*i
        window = [study[(day-DAY*j).isoformat()][0] for j in range(7) if (day-DAY*j).isoformat() in study]
        trend.append(dict(day=day.isoformat(), value=study.get(day.isoformat(), (None,))[0],
                          mean=avg(window) if len(window) >= 5 else None, n=len(window)))
    return results, trend, weekdays


def prioritize(items, groups, result):
    """All findings remain visible. Sort supported differences before exploratory links."""
    active = {"study" if g["metric"] == "STUDY_HOURS" else "sleep" if g["metric"] == "SLEEP_HOURS"
              else "exercise" for g in groups["goal"] if g["metric"] != "HOBBY_DAYS"}
    for item in items:
        a = item["groups"][0]
        effect, label = item["effect"], item["label"]
        category = item["category"]
        if category == "difference":
            b = item["groups"][1]
            direction = "higher" if effect > 0 else "lower"
            statement = f'{label} was {abs(effect):g} {item["unit"]} {direction} for {a["label"]} than for {b["label"]}.'
        elif category == "association":
            statement = f'{label} showed an exploratory rank association (ρ = {effect:g}, {a["n"]} paired days).'
        elif category == "insufficient":
            statement = f"{label} needs more matched observations."
        else:
            statement = f"{label} was inconclusive under the selected evidence rules."
        item.update(statement=statement, n=sum(g["n"] for g in item["groups"]), version=VERSION,
                    source=result["source"], createdAt=result["evidence"]["computedAt"], asOf=result["asOf"],
                    start=result["start"] if item["id"]=="weekpart" or item["unit"]=="ρ" else item["groups"][1]["label"][:10],
                    end=result["end"] if item["id"]=="weekpart" or item["unit"]=="ρ" else a["label"][-10:])
    order = {"difference": 0, "association": 1, "inconclusive": 2, "insufficient": 3}
    return sorted(items, key=lambda x: (order[x["category"]], x["dimension"] not in active,
        -min(g["n"]/max(1, g["possible"]) for g in x["groups"]),
        -abs(x["effect"] or 0)/x["threshold"], x["id"]))
