import json
from statistics import median
from time import perf_counter
from tracemalloc import start, stop, get_traced_memory
from app.lab import Trial, assign, describe, evaluate
from lab_fixture import trial


def ms(fn):
    values = []
    for _ in range(9):
        begin = perf_counter()
        fn()
        values.append((perf_counter()-begin)*1000)
    return round(median(values),4)


for n in (8,14,28):
    t = trial(n)
    body = t.model_dump_json()
    summary = lambda: [describe(t.rows,k) for k in "AB"]
    result = dict(days=2*n, validate=ms(lambda:Trial.model_validate_json(body)),
                  assign=ms(lambda:assign(t.design)), aggregate=ms(summary),
                  evaluate=ms(lambda:evaluate(t)))
    start()
    report = evaluate(t)
    result["peakKiB"] = round(get_traced_memory()[1]/1024,1)
    stop()
    print(json.dumps(dict(**result, test=report["test"])))
