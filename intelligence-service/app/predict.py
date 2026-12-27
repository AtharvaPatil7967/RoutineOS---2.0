"""Single-worker session registry. No disk loading, scheduled jobs or model activation."""
from collections import OrderedDict
from datetime import datetime, timezone
import platform

from pydantic import Field

from .contracts import Batch, Minutes
from .forecast_data import DATASET, DAY, HORIZONS, VERSION, daily, errors, interval, records, study_rows, weekly
from .forecast_model import digest, encoded, evaluate, infer
from .forecast_rules import planning

BASELINE = "weekday-28-v1"
ENGINE = "5.0"
SESSIONS = OrderedDict()


class Projection(Batch):
    nextPlan: Minutes | None = None
    estimate: int | None = Field(default=None, gt=0, le=480)


def signature(days, cutoff):
    return digest([(d.isoformat(), r["id"], r["knownAt"], r["study"])
                   for d,r in days.items() if d.isoformat() <= cutoff])


def register(batch, examples, stamp):
    if batch.source != "synthetic":
        raise ValueError("synthetic only")
    result = evaluate(examples)
    artifact = result.pop("artifact", None)
    manifest = dict(target="P01", horizon=1, algorithm="ridge", version=ENGINE, source=batch.source,
                    owner=batch.owner, dependency=platform.python_version(), dataset=DATASET,
                    features=VERSION, issued=batch.asOf, trained=datetime.now(timezone.utc).isoformat(),
                    origin=batch.end.isoformat(), inputs=stamp, evaluation=result,
                    artifactBytes=len(encoded(artifact)) if artifact else 0,
                    checksum=digest(artifact), active=False)
    return dict(manifest=manifest, id=digest(manifest), artifact=artifact, compare=False)


def verify_model(record, batch):
    meta = record["manifest"]
    return (meta["owner"] == batch.owner and batch.source == meta["source"] == "synthetic"
            and record["id"] == digest(meta) and digest(record["artifact"]) == meta["checksum"]
            and not meta["active"] and meta["version"] == ENGINE and meta["dataset"]==DATASET)


def model_summary(record, batch, query):
    if not record:
        return None
    if not verify_model(record, batch):
        raise ValueError("invalid version")
    m = record["manifest"]
    ev = m["evaluation"]
    prediction = None
    if record["compare"] and query and ev["status"]=="RESEARCH_ONLY":
        prediction = infer(record["artifact"],query.x)
    return dict(id=record["id"], status=ev["status"], trained=m["trained"], active=False,
                start=ev["test"]["start"] if "test" in ev else None, cutoff=ev.get("trainingCutoff"),
                baseline=ev.get("baseline"), candidate=ev.get("candidate"), reference=ev.get("reference"),
                coverage=ev.get("coverage"), width=ev.get("width"), bytes=m["artifactBytes"],
                shadow=prediction, comparing=record["compare"])


def history(saved, batch, days, points, stamp, issue):
    output, keep, removed = [], [], 0
    today = batch.end.isoformat()
    if issue and points and not any(v["origin"]==today and v["stamp"]==stamp for v in saved):
        saved = saved + [dict(stamp=stamp,origin=today,issued=batch.asOf,model=BASELINE,
                              points=[(p["day"],p["minutes"],p["h"]) for p in points])]
    for item in saved[-30:]:
        if item["stamp"] != signature(days,item["origin"]):
            removed += 1
            continue
        keep.append(item)
        for key, prediction, horizon in item["points"]:
            actual = days.get(datetime.fromisoformat(key).date(),{}).get("study") if key < today else None
            status = "pending" if key >= today else "expired" if actual is None else "observed"
            output.append(dict(day=key,issued=item["issued"],model=item["model"],minutes=prediction,
                               h=horizon, actual=actual,status=status))
    return keep, output[::-1], removed


def run(batch, action="forecast"):
    raw = records(batch)
    days = study_rows(raw)
    scope = (batch.owner, batch.source)
    today = batch.end.isoformat()
    stamp = signature(days,today)
    saved, model = SESSIONS.get(scope, ([],None))
    invalidated = False
    if model:
        m = model["manifest"]
        if not verify_model(model,batch) or m["inputs"] != signature(days,m["origin"]):
            model, invalidated = None, True
    samples = list(daily(batch,days)) if days else []
    available = [e for e in samples if e.cutoff==batch.end]
    points = []
    history_pairs = {}
    for h in HORIZONS:
        # Late labels cannot calibrate prior intervals.
        history_pairs[h] = [e for e in samples if e.horizon==h and e.actual is not None
                            and e.label_known==e.target and e.target<batch.end]
    for e in available:
        pairs = [(v.actual,v.baselines["weekday"]) for v in history_pairs[e.horizon]]
        point = e.baselines["weekday"]
        band = interval(pairs,point,gap=e.horizon-1)
        points.append(dict(day=e.target.isoformat(),h=e.horizon,minutes=point,n=len(e.refs),
                           method=BASELINE, metrics=errors(pairs), band=band,
                           peers=sum(d.weekday()==e.target.weekday() for d in days)))
    summary = None
    weeks = list(weekly(batch,days)) if days else []
    if weeks and weeks[0]["origin"] == batch.end:
        w = weeks[0]
        pairs = [(x["actual"],x["recent"]) for x in weeks[1:][::-1]
                 if x["actual"] is not None and x["known"]==x["target"] and x["target"]<batch.end]
        summary = dict(end=w["target"].isoformat(),observed=w["observed"], total=w["recent"],
                       remaining=round(w["recent"]-w["observed"],2), weeks=w["n"],
                       historical=w["historical"],metrics=errors(pairs),
                       band=interval(pairs,w["recent"],w["observed"],10080))
    cohort = history_pairs[1]
    if action in ("train","compare","rollback"):
        if batch.source!="synthetic":
            raise ValueError("training disabled")
        if action=="train":
            if not model or model["manifest"]["inputs"] != stamp:
                model = register(batch,cohort,stamp)
        elif model:
            model = dict(model, compare=action=="compare" and
                         model["manifest"]["evaluation"]["status"]=="RESEARCH_ONLY")
    model_view = model_summary(model,batch,available[0] if available else None)
    keep, past, removed = history(saved,batch,days,points,stamp,action=="issue")
    if saved or keep or model or scope in SESSIONS:
        SESSIONS[scope] = (keep,model)
        SESSIONS.move_to_end(scope)
        if len(SESSIONS)>32:
            SESSIONS.popitem(last=False)
    by_date = {e.target:e.baselines["weekday"] for e in cohort}
    chart = []
    for i in reversed(range(28)):
        day = batch.end-i*DAY
        chart.append(dict(day=day.isoformat(),actual=days.get(day,{}).get("study"),replay=by_date.get(day)))
    return dict(version=ENGINE, owner=batch.owner,source=batch.source,asOf=batch.asOf,origin=today,
                generated=datetime.now(timezone.utc).isoformat(), model=model_view,
                state="BASELINE_AVAILABLE" if points else "INSUFFICIENT_DATA" if days else "NO_DATA",
                first=min(days).isoformat() if days else None, last=max(days).isoformat() if days else None,
                n=len(days), matched=len(cohort), invalidated=invalidated, removed=removed,
                sources=[r["id"] for r in raw], history=past, daily=points, weekly=summary, chart=chart,
                **planning(batch,raw,days,points,batch.nextPlan,batch.estimate))
