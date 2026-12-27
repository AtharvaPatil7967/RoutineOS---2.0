"""Run on synthetic inputs only. One CPU process. No data saved by the worker."""
from statistics import median
import json
import time
import tracemalloc

from app.predict import Projection, run, SESSIONS
from app.forecast_data import records, study_rows, daily, METHODS, errors, interval, weekly
from app.forecast_model import evaluate, encoded, fit, infer
from fixtures import series
from test_support import worker


def timed(func, repeats=3):
    results = []
    for _ in range(repeats):
        start = time.perf_counter()
        v = func()
        results.append((time.perf_counter()-start)*1000)
    return round(median(results),3),v


def samples(b,h):
    return [e for e in daily(b,study_rows(records(b)),(h,)) if e.actual is not None and e.target<b.end]


if __name__ == "__main__":
    with worker() as w:
        print(json.dumps(dict(startup=w.cold_ms)),flush=True)
        for n in (30, 300, 1000):
            b = Projection(**series(n,"trend").model_dump())
            body = b.model_dump_json().encode()
            def fetch():
                code,result = w.call("predict/forecast",body)
                assert code==200 and result["n"]==n
            first,_ = timed(fetch,1)
            warm,_ = timed(fetch)
            dataset,rows = timed(lambda: samples(b,1))
            baseline,_ = timed(lambda:[errors([(e.actual,e.baselines[k]) for e in rows]) for k in METHODS])
            candidate,ev = timed(lambda:evaluate(rows))
            stats = dict(n=n,first=first,warm=warm,dataset=dataset,baseline=baseline,candidate=candidate)
            if "artifact" in ev:
                train,model = timed(lambda:fit(rows[:ev["test"]["train"]]))
                cold,_ = timed(lambda:infer(model,rows[-1].x),1)
                latency,_ = timed(lambda:infer(model,rows[-1].x),101)
                stats.update(train=train,bytes=len(encoded(model)),firstRidge=cold,warmRidge=latency)
            tracemalloc.start()
            run(b, "train")
            stats["peakKiB"] = round(tracemalloc.get_traced_memory()[1]/1024,1)
            tracemalloc.stop()
            SESSIONS.clear()
            print(json.dumps(stats),flush=True)
    for pattern in ("stable","seasonal","trend","noisy","missing","shift"):
        b = series(300,pattern)
        for h in (1,2,3):
            rows = samples(b,h)
            ev = evaluate(rows)
            pairs = [(e.actual,e.baselines["weekday"]) for e in rows]
            ev.pop("artifact",None)
            print(json.dumps(dict(pattern=pattern,h=h,n=len(rows),baseline=errors(pairs),
                                  band=interval(pairs,120,gap=h-1),evaluation=ev)),flush=True)
        weeks = list(weekly(b,study_rows(records(b))))
        pairs = [(w["actual"],w["recent"]) for w in weeks[::-1] if w["actual"] is not None]
        print(json.dumps(dict(pattern=pattern,weekly=errors(pairs),band=interval(pairs,630,0,10080))),flush=True)
    for offset in range(7):
        b=series(1000,"noisy")
        from fixtures import END
        from datetime import timedelta
        b.rows=b.rows[offset:]
        b.asOf=(END-timedelta(days=offset)).isoformat()+"T23:59:00Z"
        weeks = list(weekly(b,study_rows(records(b))))
        pairs = [(w["actual"],w["recent"]) for w in weeks[::-1] if w["actual"] is not None and w["target"]<b.end]
        print(json.dumps(dict(suffix=(6-b.end.weekday()) or 7, weekly=errors(pairs),
                              band=interval(pairs,630,0,10080))),flush=True)
