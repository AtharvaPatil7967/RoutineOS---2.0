"""Local synthetic timing, no database or network beyond the test worker."""
from statistics import median
import json
import time
import tracemalloc

from app.simulation import budget, calculate, context
from app.experiments import sample, simulate
from fixtures import series
from scenario_fixture import example
from test_support import worker


def elapsed(fn):
    values=[]
    for _ in range(7):
        start=time.perf_counter()
        fn()
        values.append((time.perf_counter()-start)*1000)
    return round(median(values),4)


with worker() as w:
    for n in (30,300,1000):
        e=example(series(n,"noisy"),length=7,deadline=7,days=list(range(7)),low=55,high=95,
                  iterations=5000,target=600)
        s=e.proposals[0]
        ctx=context(e)
        r=calculate(s,ctx)
        assert r["feasible"]
        e.proposals.extend([s.model_copy(update=dict(key="B",study=100)),
                            s.model_copy(update=dict(key="C",study=140))])
        body=e.model_dump_json().encode()
        def http():
            status,data=w.call("simulation/compare",body)
            assert status==200 and len(data["results"])==3
        stats=dict(rows=n,budget=elapsed(lambda:[budget(s,ctx,i) for i in range(7)]),
                   deterministic=elapsed(lambda:calculate(s,ctx)),sampling=elapsed(lambda:sample(s,r)),
                   compare=elapsed(lambda:simulate(e)),http=elapsed(http))
        tracemalloc.start()
        simulate(e)
        stats["peakKiB"]=round(tracemalloc.get_traced_memory()[1]/1024,1)
        tracemalloc.stop()
        print(json.dumps(stats),flush=True)
