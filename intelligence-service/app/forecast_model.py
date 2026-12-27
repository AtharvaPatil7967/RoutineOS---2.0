"""Small standardized ridge candidate with a fixed penalty and chronological gates."""
from hashlib import sha256
import json
from math import sqrt, log
from statistics import fmean, pstdev

from .forecast_data import METHODS, clamp, errors, radius

PENALTY = 8.0
MINIMUM = 140


def encoded(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def digest(value):
    return sha256(encoded(value)).hexdigest()


def fit(train):
    # Solve the positive-definite regularized normal equations by Cholesky.
    columns = list(zip(*(e.x for e in train)))
    means = [fmean(c) for c in columns]
    sd = [pstdev(c) or 1 for c in columns]
    z = [[(v-m)/s for v in c] for c, m, s in zip(columns, means, sd)]
    y = [e.actual for e in train]
    center = fmean(y)
    def dot(a, b):
        return sum(x*v for x, v in zip(a, b))
    l, forward = [], []
    for i, c in enumerate(z):
        row = []
        for j in range(i):
            row.append((dot(c, z[j])-dot(row, l[j]))/l[j][j])
        diag = sqrt(dot(c, c)+PENALTY-dot(row, row))
        forward.append((dot(c, [v-center for v in y])-dot(row, forward))/diag)
        l.append(row+[diag])
    beta = [0.]*len(z)
    for i in reversed(range(len(z))):
        beta[i] = (forward[i] - sum(l[j][i]*beta[j] for j in range(i+1, len(z))))/l[i][i]
    return dict(mean=means, scale=sd, beta=beta, intercept=center, penalty=PENALTY)


def infer(model, x):
    return clamp(model["intercept"]+sum(b*(v-m)/s for b, v, m, s in
                 zip(model["beta"], x, model["mean"], model["scale"], strict=True)))


def evaluate(rows):
    """One horizon, owner and source. Final labels are scored only after selection."""
    if len({(r.owner, r.source, r.horizon, r.version, r.features) for r in rows}) > 1:
        raise ValueError("mixed cohort")
    if any(r.actual is None or not 0 <= r.actual <= 1440 or r.target <= r.cutoff or
           (r.target-r.cutoff).days != r.horizon or not r.label_known or
           r.label_known < r.target or r.label_id in r.refs for r in rows):
        raise ValueError("invalid outcome")
    if any(a.target >= b.target for a,b in zip(rows, rows[1:])):
        raise ValueError("order")
    # Late labels are never available to an earlier fit, selection or calibration.
    n = len(rows)
    if n < MINIMUM:
        return dict(status="INSUFFICIENT_DATA" if n else "NO_DATA")
    a, b, c, t = [int(n*f) for f in (.4, .5, .6, .8)]
    def before(i, j):
        return [r for r in rows[i:j] if r.label_known <= rows[j].cutoff]
    train, calibration, final = before(0, c), before(c, t), rows[t:]
    if len(calibration)<20 or len(final)<20 or len(train)<50:
        return dict(status="INSUFFICIENT_DATA")
    if pstdev(r.actual for r in train) < 1:
        return dict(status="BASELINE_AVAILABLE")
    history = {k: [] for k in (*METHODS, "ridge")}
    folds = []
    def span(fit_rows, test):
        return dict(start=fit_rows[0].target.isoformat(), cutoff=test[0].cutoff.isoformat(),
                    last=max(r.label_known for r in fit_rows).isoformat(), train=len(fit_rows),
                    first=test[0].target.isoformat(), end=test[-1].target.isoformat(), n=len(test))
    for i, j in [(a, b), (b, c)]:
        past, val = before(0, i), before(i, j)
        if len(past)<40 or len(val)<10:
            return dict(status="INSUFFICIENT_DATA")
        model = fit(past)
        fold = span(past, val)
        for k, pairs in history.items():
            part = [(r.actual, infer(model, r.x) if k=="ridge" else r.baselines[k]) for r in val]
            pairs.extend(part)
            fold[k] = errors(part)["mae"]
        folds.append(fold)
    scores = {k: errors(v) for k,v in history.items()}
    best = min(METHODS, key=lambda k: scores[k]["mae"])
    improved = (scores["ridge"]["mae"] < scores[best]["mae"]*.95 and
                all(f["ridge"] < f[best] for f in folds))
    model = fit(train)
    width = radius([(r.actual, infer(model, r.x)) for r in calibration])
    pred = [(r.actual, infer(model, r.x)) for r in final]
    test = errors(pred)
    base = errors([(r.actual, r.baselines[best]) for r in final])
    coverage = fmean(abs(y-p) <= width for y,p in pred)
    spread = fmean(min(1440,p+width)-max(0,p-width) for y,p in pred)
    density = len(train)/((train[-1].target-train[0].target).days+1)
    passed = (density >= .65 and improved and test["mae"] < base["mae"] and coverage >= .8
              and spread <= 360 and spread <= 8*max(base["mae"],1))
    return dict(status="RESEARCH_ONLY" if passed else "VALIDATION_FAILED",
                baseline=best, validation=scores, folds=folds, candidate=test, reference=base,
                calibration=span(train, calibration), test=span(train, final),
                coverage=round(coverage,4), width=round(spread,2), artifact=model,
                trainingCutoff=max(r.label_known for r in train).isoformat(), density=round(density,3))


def empirical(labels):
    """Only for comparable, resolved binary targets."""
    if any(type(v) is not bool for v in labels):
        raise ValueError("unresolved label")
    return fmean(labels) if len(labels)>=30 and min(sum(labels),len(labels)-sum(labels))>=5 else None


def calibration_audit(pairs):
    if any(type(y) is not bool or not 0 <= p <= 1 for y,p in pairs):
        raise ValueError("outcome or probability")
    if empirical([y for y,p in pairs]) is None:
        return None
    tp = sum(y and p>=.5 for y,p in pairs)
    positives = sum(y for y,p in pairs)
    calls = sum(p>=.5 for y,p in pairs)
    groups = [[(y,p) for y,p in pairs if min(int(p*5),4)==i] for i in range(5)]
    return dict(brier=fmean((y-p)**2 for y,p in pairs),
                logLoss=-fmean(log(max(1e-12, p if y else 1-p)) for y,p in pairs),
                precision=tp/calls if calls else None, recall=tp/positives, f1=2*tp/(calls+positives),
                bins=[dict(n=len(g),expected=fmean(p for y,p in g), observed=fmean(y for y,p in g))
                      for g in groups if g])
