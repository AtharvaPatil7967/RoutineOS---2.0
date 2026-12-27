"""Transparent planning constraints. No classification probabilities in the live path."""
from datetime import date
from statistics import fmean, median
from .forecast_data import DAY


def duration(category, labels, estimate=None, *, comparable=False):
    """labels are independent (category, elapsed whole minutes) pairs for one owner."""
    if any(type(v) is not int or not 0 < v <= 1440 for k,v in labels):
        raise ValueError("elapsed minutes")
    if estimate is not None and (type(estimate) is not int or not 0 < estimate <= 480):
        raise ValueError("estimate")
    selected = [v for k,v in labels if k==category]
    method = "category median"
    if len(selected)<5 and comparable and len(labels)>=15:
        selected = [v for k,v in labels]
        method = "global median"
    if len(selected)>=5:
        value = median(selected)
        return dict(method=method, minutes=value, n=len(selected),
                    mad=median(abs(v-value) for v in selected))
    return dict(method="entered estimate" if estimate else "unavailable", minutes=estimate,
                n=len(selected), mad=None)


def planning(batch, rows, days, forecast, tomorrow, estimate):
    end = batch.end
    today = end.isoformat()
    plans = {date.fromisoformat(r["day"]):r["planned"] for r in rows
             if r["kind"]=="plan" and r["planned"] and r["day"] < today}
    rates = {d:min(1, days[d]["study"]/p) for d,p in plans.items()
             if d in days and (end-d).days <= 28}
    ratio = round(fmean(rates.values()),4) if tomorrow and len(rates)>=7 and max(rates)>=end-7*DAY else None
    alerts = []
    def flag(code, kind, actual, reference, n):
        alerts.append(dict(code=code, kind=kind, value=actual, reference=reference, n=n, issued=batch.asOf))
    recent = [d for d in days if d>end-28*DAY]
    if not forecast:
        stale = bool(days) and max(days)<end-2*DAY
        flag("stale" if stale else "sparse","evidence",
             (end-max(days)).days if stale else len(recent), 2 if stale else 14, len(recent))
    elif tomorrow and forecast[0]["minutes"]+15 <= tomorrow:
        flag("plan gap","forecast",forecast[0]["minutes"],tomorrow,forecast[0]["n"])
    weeks = [[v for d,v in rates.items() if i*7 < (end-d).days <= (i+1)*7] for i in (0,1)]
    if min(map(len,weeks))>=5 and fmean(weeks[1])-fmean(weeks[0]) >= .15:
        flag("adherence drop","observed",round(100*fmean(weeks[0]),2),
             round(100*fmean(weeks[1]),2),sum(map(len,weeks)))
    goals = [r for r in rows if r["kind"]=="goal" and r["metric"]=="STUDY_HOURS"
             and r["period"]=="WEEKLY"]
    goal = None
    if goals:
        target = round(goals[-1]["target"]*60,2)
        monday = end - DAY*end.weekday()
        progress = [r["study"] for d,r in days.items() if d >= monday]
        past = [r["study"] for d,r in days.items() if monday-28*DAY <= d < monday]
        remaining = 6-end.weekday()
        gap = max(0,round(target-sum(progress),2))
        rate = round(fmean(past),2) if len(past)>=14 else None
        required = round(gap/remaining,2) if remaining else None
        status = "insufficient"
        if not gap:
            status = "reached"
        elif len(progress)==end.weekday()+1 and remaining and rate is not None:
            status = "possible shortfall" if gap>rate*remaining else "feasible at past pace"
            if status=="possible shortfall":
                flag("pace gap","observed",rate,required,len(past))
        goal = dict(status=status,target=target,progress=sum(progress),days=remaining,required=required,
                    gap=gap,rate=rate,n=len(past),measured=len(progress),effective=goals[-1]["day"])
    return dict(goal=goal, adherence=dict(ratio=ratio,n=len(rates),plan=tomorrow),
                task=duration(None, [], estimate), alerts=alerts)
