"""Isolated CPU/HTTP medians, synthetic routines only."""
from benchmark import elapsed
from fixtures import batch
from test_support import worker
from app.features import compute
from app.pipeline import normalize, validate
from app.twin import dimensions
from app.patterns import discover, prioritize
import json
import time
import tracemalloc

if __name__ == "__main__":
    with worker() as service:
        print("Worker ready ms", service.cold_ms)
        for n in [30, 100, 300, 1000]:
            b = batch(n)
            rows = normalize(validate(b)[0])
            report = compute(b)
            f = report["features"]
            def metrics():
                return dimensions(b, rows, f)
            groups = metrics()[1]
            def patterns():
                return discover(b, groups)
            results = patterns()[0]
            def insights():
                return prioritize(results, groups, report)
            payload = b.model_dump_json().encode()
            def fetch(path="behavioral/profile"):
                status, result = service.call(path, payload)
                assert status == 200 and result["accepted"] == n
            start = time.perf_counter()
            fetch()
            first = round((time.perf_counter()-start)*1000, 2)
            stats = dict(rows=n, first=first, profile=elapsed(metrics), discovery=elapsed(patterns),
                         insights=elapsed(insights), full=elapsed(lambda: compute(b, "profile")),
                         warm=elapsed(fetch), readiness=elapsed(lambda: fetch("features/build")))
            tracemalloc.start()
            compute(b, "profile")
            stats["peakKiB"] = round(tracemalloc.get_traced_memory()[1]/1024, 1)
            tracemalloc.stop()
            print(json.dumps(stats), flush=True)
