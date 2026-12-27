"""Local controlled comparison, values express allocations, never observed effects."""
import json
import tracemalloc
from time import perf_counter
from statistics import median
from app.optimization import generate, validate, search, metrics, capacity, Event
from optimization_fixture import case


def ms(fn):
    timings = []
    for _ in range(9):
        start = perf_counter()
        fn()
        timings.append((perf_counter()-start)*1000)
    return round(median(timings), 4)


def assess(p, rows):
    m = metrics(p, rows)
    return dict(violations=validate(p,rows), weight=m["priority"], covered=m["covered"],
                deferred=sum(t.minutes for t in p.tasks)-m["assigned"], changes=m["changes"],
                utilization=round(100*m["assigned"]/sum(capacity(d) for d in p.days),1))


for n in (6,10,25,50):
    for load in ("open","constrained","impossible"):
        p = case(n,3 if n <= 10 else 7,600 if load=="open" else 180)
        p.days[0].available -= 60
        p.event = Event(kind="loss",origin="confirmed",task=None,value=60)
        if load == "impossible":
            p.tasks[0].required = True
            p.tasks[0].minutes = 240
        original = [dict(id=t.id, day=t.original, at=None, minutes=t.minutes) for t in p.tasks]
        result = generate(p)
        rows = {c["strategy"]: c["rows"] for c in result["candidates"]}
        stats = dict(n=n,load=load,validation=ms(lambda:validate(p,original)),
                     greedy=ms(lambda:search(p,"priority")),
                     exact=ms(lambda:search(p,"priority",True)) if n==6 else None,
                     recovery=ms(lambda:generate(p)),
                     comparison=ms(lambda:[metrics(p,r) for r in rows.values()]),
                     status=result["status"],O0=assess(p,original))
        for label,k in (("O1","priority"),("O2","search"),("O3","balanced")):
            if k in rows:
                stats[label] = assess(p,rows[k])
        tracemalloc.start()
        generate(p)
        stats["peakKiB"] = round(tracemalloc.get_traced_memory()[1]/1024,1)
        tracemalloc.stop()
        print(json.dumps(stats))
