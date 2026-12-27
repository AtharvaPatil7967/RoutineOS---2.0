"""CPU phase medians, traced Python allocation and warm local HTTP for synthetic inputs."""
import json
import statistics
import time
import tracemalloc
from fixtures import batch
from app.pipeline import normalize, validate
from app.features import quality, features, compute
from test_support import worker


def elapsed(fn):
    samples = []
    for _ in range(5):
        start = time.perf_counter()
        fn()
        samples.append((time.perf_counter()-start)*1000)
    return round(statistics.median(samples), 3)


if __name__ == "__main__":
    with worker() as service:
        print("coldMs", service.cold_ms)
        for n in [30,100,300,1000]:
            b=batch(n)
            valid,issues=validate(b)
            rows=normalize(valid)
            f=features(b,rows)
            payload=b.model_dump_json().encode()

            def warm():
                status, result = service.call("features/build",payload)
                assert status==200 and result["accepted"]==n

            warm()
            measurements=dict(n=n,validate=elapsed(lambda:validate(b)),
                normalize=elapsed(lambda:normalize(valid)),
                features=elapsed(lambda:features(b,rows)),
                quality=elapsed(lambda:quality(b,rows,f,issues)),http=elapsed(warm))
            tracemalloc.start()
            compute(b)
            measurements["peakPythonKiB"]=round(tracemalloc.get_traced_memory()[1]/1024,1)
            tracemalloc.stop()
            print(json.dumps(measurements))
