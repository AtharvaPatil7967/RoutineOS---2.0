"""M09. Randomized adjacent pairs, with a separate descriptive path."""
from datetime import date, timedelta
from random import Random
from statistics import fmean, median
from typing import Literal

from pydantic import Field, model_validator
from .contracts import Contract, Day, Id

Metric = Literal["study", "tasks", "execution", "focus", "habits", "goal",
                 "recovery", "count", "fraction"]
Arm = Literal["A", "B"]
VERSION = "8.0"


class Design(Contract):
    version: Literal["8.0"]
    owner: Id
    source: Literal["synthetic", "user-entered"]
    revision: int = Field(ge=1, le=100)
    start: Day
    pairs: int = Field(ge=2, le=28)
    gap: int = Field(ge=0, le=1)
    method: Literal["blocked", "crossover", "manual"]
    manual: str = Field(max_length=56, pattern="^[AB]*$")
    seed: int = Field(ge=0, le=2147483647)
    minimum: int = Field(ge=2, le=28)
    threshold: float = Field(gt=0, le=10000)
    primary: Metric
    secondary: Metric | None

    @model_validator(mode="after")
    def check(self):
        date.fromisoformat(self.start)
        if self.secondary in (self.primary, "fraction", "count") or self.minimum > self.pairs:
            raise ValueError("Unsupported outcomes or minimum")
        if self.method == "manual":
            if len(self.manual) != 2*self.pairs or min(self.manual.count(a) for a in "AB") < self.minimum:
                raise ValueError("Unbalanced manual plan")
        elif self.manual:
            raise ValueError("Cannot override assignment")
        return self


class Reading(Contract):
    day: Day
    assigned: Arm
    followed: Literal["A", "B", "other"] | None
    value: float | None = Field(ge=0, le=10000)
    secondary: float | None = Field(ge=0, le=10000)
    deviation: bool


class Trial(Contract):
    design: Design
    rows: list[Reading] = Field(min_length=4, max_length=56)
    closed: Day
    interrupted: bool
    late: bool
    state: Literal["completed", "insufficient"]

    @model_validator(mode="after")
    def check(self):
        d = self.design
        if [(r.day, r.assigned) for r in self.rows] != calendar(d):
            raise ValueError("Assignment mismatch")
        if date.fromisoformat(self.closed) <= date.fromisoformat(self.rows[-1].day):
            raise ValueError("No interim inference")
        for r in self.rows:
            for key, v in [(d.primary, r.value), (d.secondary, r.secondary)]:
                if v is not None and (key is None or v > limit(key)):
                    raise ValueError("Invalid measurement")
        return self


def limit(key):
    return 1440 if key == "study" else 10000 if key == "count" else 100


def calendar(d):
    rng = Random(d.seed)
    if d.method == "manual":
        sequence = d.manual
    elif d.method == "crossover":
        sequence = ("ABBA"*d.pairs)[:2*d.pairs]
    else:
        sequence = "".join(rng.choice(("AB","BA")) for _ in range(d.pairs))
    start = date.fromisoformat(d.start)
    return [((start + timedelta(days=i*(d.gap+1))).isoformat(), a)
            for i, a in enumerate(sequence)]


def header(d):
    return dict(version=VERSION, owner=d.owner, source=d.source, revision=d.revision)


def assign(d):
    return dict(**header(d), sequence=[dict(day=k, assigned=a) for k, a in calendar(d)])


def mean(xs):
    return round(fmean(xs), 6) if xs else None


def describe(rows, arm):
    group = [r for r in rows if r.assigned == arm]
    values = [r.value for r in group if r.value is not None]
    matched = [r for r in group if r.followed == arm]
    secondary = [r.secondary for r in group if r.secondary is not None]
    return dict(n=len(values), missing=len(group)-len(values), assigned=len(group),
                mean=mean(values), median=median(values) if values else None,
                adhered=len(matched), known=sum(r.followed is not None for r in group),
                exploratory=mean([r.value for r in matched if r.value is not None]),
                secondary=mean(secondary), secondaryN=len(secondary))


def randomization(deltas):
    # Sharp no-effect null. Each admissible assignment swaps whole pair labels.
    target = abs(sum(deltas)) - 1e-8
    n = len(deltas)
    exact = n <= 14
    draws = 2**n if exact else 8192
    rng = Random(8027001)
    extreme = 0
    for i in range(draws):
        mask = i if exact else rng.getrandbits(n)
        value = sum(-x if (mask >> j) & 1 else x for j, x in enumerate(deltas))
        extreme += abs(value) >= target
    p = extreme/draws if exact else (extreme+1)/(draws+1)
    return dict(method="exact" if exact else "sampled", draws=draws, p=round(p, 8))


def evaluate(t):
    d, rows = t.design, t.rows
    a, b = (describe(rows, k) for k in "AB")
    delta = None if not a["n"] or not b["n"] else round(a["mean"]-b["mean"], 6)
    reasons = []
    test = None
    missing = a["missing"]+b["missing"]
    if missing:
        reasons.append("Missing outcomes were excluded. Group coverage may differ.")
    if any(r.followed != r.assigned for r in rows):
        reasons.append("Adherence is incomplete or unknown.")
    if t.interrupted or any(r.deviation for r in rows):
        reasons.append("Pause, deviation, carryover or concurrent change reported.")
    if t.late:
        reasons.append("The first UTC day had already started at activation.")
    if d.method != "blocked":
        reasons.append("Fixed order or manual assignment allows time-related confounding.")
    elif d.pairs < 6:
        reasons.append("Fewer than six randomized pairs.")
    else:
        ab = sum(r.assigned=="A" for r in rows[::2])
        if min(ab,d.pairs-ab) < 2:
            reasons.append("Too little representation of both pair orders.")
    if a["n"]+b["n"] == 0:
        status = "NO_RESULTS"
    elif min(a["n"],b["n"]) < d.minimum:
        status = "INSUFFICIENT_OBSERVATIONS"
    elif d.method != "blocked":
        status = "DESCRIPTIVE_RESULTS"
    elif reasons:
        status = "PROTOCOL_LIMITATIONS"
    else:
        ab, ba = [], []
        for x,y in zip(rows[::2],rows[1::2]):
            if x.assigned == "A":
                ab.append(x.value-y.value)
            else:
                ba.append(y.value-x.value)
        if abs(fmean(ab)-fmean(ba)) >= max(d.threshold, abs(delta)):
            reasons.append("Differences depend strongly on order. Check drift or carryover.")
            status = "PROTOCOL_LIMITATIONS"
        elif not any(ab+ba):
            reasons.append("No within-pair differences were observed.")
            status = "INCONCLUSIVE"
        else:
            test = randomization(ab+ba)
            supported = test["p"] <= 0.05 and abs(delta) >= d.threshold
            status = "SUPPORTED_DIFFERENCE" if supported else "INCONCLUSIVE"
            if abs(delta) < d.threshold:
                reasons.append("Below the prespecified practical threshold.")
            if test["p"] > 0.05:
                reasons.append("The pair randomization test did not meet the 0.05 rule.")
    reasons.append("One person and period. Drift, carryover and self-report can limit interpretation.")
    return dict(**header(d), a=a, b=b, effect=delta, test=test,
                status=status, reasons=reasons,
                review=("A" if delta > 0 else "B") if status=="SUPPORTED_DIFFERENCE" else None)
