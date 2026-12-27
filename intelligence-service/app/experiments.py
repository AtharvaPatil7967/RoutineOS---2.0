"""M07. Fixed-input experiments. No mutations or schedule optimization."""
from random import Random
from statistics import fmean, median
from .simulation import VERSION, BASELINE, calculate, context


def summary(values):
    a=sorted(values)
    return dict(mean=round(fmean(a),2),median=round(median(a),2),
                p10=round(a[(len(a)-1)//10],2),p90=round(a[-1-(len(a)-1)//10],2))


def sample(s,r):
    if not s.iterations or s.low is None or s.high is None or not r["feasible"]:
        return None
    rng=Random(s.seed)
    # One common completion fraction per trial, shared across the whole horizon.
    simulated=[r["due"]*rng.uniform(s.low,s.high)/100 for _ in range(s.iterations)]
    gaps=[max(0,r["target"]-r["observed"]-v) for v in simulated]
    return dict(study=summary(simulated),shortfall=summary(gaps),hits=gaps.count(0),
                seed=s.seed,iterations=s.iterations,method="shared uniform rate")


def overview(v,base):
    def delta(k):
        return round(v[k]-base[k],2) if v[k] is not None and base[k] is not None else None
    return dict(planned=v["due"],completed=v["completed"],shortfall=v["shortfall"],
                free=v["totals"]["free"],over=v["totals"]["over"],capacity=v["totals"]["capacity"],
                feasible=v["feasible"],violations=v["violations"],deadline=v["deadline"],
                change=delta("completed"),gapChange=delta("shortfall"))


def sensitivity(s,ctx,r):
    k=s.axis
    current=len(s.days) if k=="days" else r[k] if k in ("rate","target") else getattr(s,k)
    if current is None or not s.change:
        return None
    new=round(current+s.change,2)
    if k=="days":
        if not 0<=new<=s.length:
            return None
        days=sorted(s.days)+[i for i in range(s.length) if i not in s.days]
        value=days[:new]
    elif k=="target":
        # Vary the target while preserving the linked observed prefix.
        if not 1<=new<=10080:
            return None
        if s.target is None:
            ctx={**ctx,"goal":dict(ctx["goal"],target=new)}
            value=None
        else:
            value=new
    elif not 0<=new<=(100 if k=="rate" else 1440):
        return None
    else:
        value=new
    changed=s.model_copy(update={k:value})
    return dict(axis=k,before=current,after=new,result=overview(calculate(changed,ctx),r))


def simulate(exp):
    ctx=context(exp)
    batch=exp.batch
    out=[]
    first=exp.proposals[0]
    def period(p):
        return p.start,p.length,p.target,p.deadline
    for s in exp.proposals:
        r=calculate(s,ctx)
        scenario=s.model_copy(update={"deadline":max(0,s.deadline-1)}) if s.shock=="deadline" else s
        disrupted=calculate(scenario,ctx,s.shock)
        out.append(dict(key=s.key,base=r,uncertainty=sample(s,r),sensitivity=sensitivity(s,ctx,r),
                        disruption=overview(disrupted,r),comparable=period(s)==period(first)))
    return dict(version=VERSION,feature="1.0",owner=batch.owner,source=batch.source,asOf=batch.asOf,
                baseline=BASELINE,rate=ctx["rate"],matched=ctx["n"],maxStudy=ctx["maxStudy"],
                goal=ctx["goal"],results=out)
