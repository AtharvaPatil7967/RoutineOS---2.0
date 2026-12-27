"""M12. UTC minutes, half-open windows, additive allocation ledger."""
from datetime import date, datetime
from typing import Annotated, Literal
from pydantic import Field, model_validator

from .contracts import Batch, Contract, Day, Id, Minutes
from .forecast_data import DAY, daily, records, study_rows
from .predict import BASELINE
from .forecast_rules import planning

VERSION = "6.0"
Offset = Annotated[int, Field(ge=0, le=6)]
Rate = Annotated[float, Field(ge=0, le=100)]
Kind = Literal["work", "college", "exercise", "travel", "projects", "personal", "rest"]


class Block(Contract):
    offset: Offset
    kind: Literal["fixed","task","study"]
    at: int = Field(ge=0, lt=1440)
    minutes: int = Field(gt=0, le=1440)

    @model_validator(mode="after")
    def within_day(self):
        if self.at+self.minutes>1440:
            raise ValueError("split overnight blocks")
        return self


class Proposal(Contract):
    key: Id
    start: Day
    length: int = Field(ge=1, le=7)
    deadline: int = Field(ge=0, le=7)
    target: int | None = Field(ge=1, le=10080)
    days: list[Offset] = Field(max_length=7)
    study: Minutes
    policy: Literal["add","replace"]
    rate: Rate | None
    opening: Minutes
    closing: Minutes
    available: Minutes
    fixed: Minutes
    rest: Minutes
    personal: Minutes
    task: Minutes
    category: Kind
    blocks: list[Block] = Field(max_length=12)
    spare: Minutes
    low: Rate | None
    high: Rate | None
    iterations: int = Field(ge=0,le=5000)
    seed: int = Field(ge=0,le=2147483647)
    axis: Literal["study","available","fixed","task","rate","days","target"]
    change: int = Field(ge=-1440,le=1440)
    shock: Literal["session","loss","commitment","defer","day","deadline"]
    loss: Minutes

    @model_validator(mode="after")
    def validate_period(self):
        date.fromisoformat(self.start)
        if (self.opening>=self.closing or self.deadline>self.length or
                len(set(self.days))!=len(self.days) or
                any(i>=self.length for i in self.days+[b.offset for b in self.blocks]) or
                (self.low is not None and self.high is not None and self.low>=self.high)):
            raise ValueError("invalid assumptions")
        return self


class Planned(Contract):
    day: Day
    study: Minutes
    other: int = Field(ge=0, le=2880)
    rest: Minutes


class Experiment(Contract):
    version: Literal["6.0"]
    batch: Batch
    plans: list[Planned] = Field(max_length=35)
    proposals: list[Proposal] = Field(min_length=1,max_length=3)

    @model_validator(mode="after")
    def distinct(self):
        if (len({s.key for s in self.proposals})!=len(self.proposals) or
                len({p.day for p in self.plans})!=len(self.plans)):
            raise ValueError("duplicate")
        for s in self.proposals:
            first = date.fromisoformat(s.start)
            if not self.batch.end<=first<=self.batch.end+28*DAY:
                raise ValueError("start outside range")
        return self


def context(experiment):
    batch = experiment.batch
    rows = records(batch)
    days = study_rows(rows)
    # Use the approved rule directly. No prediction history or training operation.
    points = {e.target:e.baselines["weekday"] for e in daily(batch,days)
              if e.cutoff == batch.end} if days else {}
    # Historical rate needs seven matched plan dates. No tomorrow plan is required here.
    ratios = {date.fromisoformat(p["day"]):p["planned"] for p in rows
              if p["kind"]=="plan" and p["planned"] and p["day"]<batch.end.isoformat()}
    matched = [min(1,days[d]["study"]/v) for d,v in ratios.items()
               if d in days and (batch.end-d).days<=28]
    recent = any(d in days and (batch.end-d).days<=7 for d in ratios)
    rate = round(sum(matched)*100/len(matched),2) if len(matched)>=7 and recent else None
    goal = planning(batch,rows,days,[],None,None)["goal"]
    now = datetime.fromisoformat(batch.asOf)
    minute = now.hour*60+now.minute+int(bool(now.second or now.microsecond))
    return dict(today=batch.end,minute=minute,goal=goal,
                observed=days.get(batch.end,{}).get("study",0),
                maxStudy=max((d["study"] for d in days.values()),default=None),
                points=points,rate=rate,n=len(matched),plans={p.day:p for p in experiment.plans})


def union(intervals):
    cursor, total = 0,0
    for start,end in sorted(intervals):
        total += max(0,end-max(cursor,start))
        cursor = max(cursor,end)
    return total


def budget(s,ctx,i,shock=None):
    day = date.fromisoformat(s.start)+i*DAY
    key = day.isoformat()
    elapsed = ctx["minute"] if day==ctx["today"] else 0
    opening = max(s.opening,elapsed)
    window = max(0,s.closing-opening)
    limit = min(window,s.available)
    issues=[]
    if i==0:
        if shock=="loss":
            limit=max(0,limit-s.loss)
        if shock=="day":
            limit=0
    fixed = s.fixed+(s.loss if shock=="commitment" and i==0 else 0)
    timed, all_slots = [],[]
    extra = extra_study = 0
    for b in s.blocks:
        if b.offset!=i:
            continue
        end=b.at+b.minutes
        if end<=elapsed:
            if b.kind!="fixed":
                issues.append("elapsed task")
            continue
        start=max(elapsed,b.at)
        if start<opening or end>s.closing or (b.at<elapsed and b.kind!="fixed"):
            issues.append("outside window")
        slot=(start,end)
        if any(start<y and x<end for x,y in all_slots):
            issues.append("overlap")
        all_slots.append(slot)
        if b.kind=="fixed":
            if any(start<y and x<end for x,y in timed):
                issues.append("fixed conflict")
            timed.append(slot)
        elif b.kind=="study":
            extra_study+=b.minutes
        else:
            extra+=b.minutes
    fixed+=union(timed)
    plan=ctx["plans"].get(key)
    existing=max(0,plan.study-(ctx["observed"] if day==ctx["today"] else 0)) if plan else 0
    kept=existing if s.policy=="add" else 0
    protected=max(s.rest,plan.rest if plan else 0)+s.personal
    other=plan.other if plan else 0
    proposal=s.study if i in s.days and not (shock=="session" and i==min(s.days)) else 0
    study=kept+proposal+extra_study
    task=(0 if i==0 and shock=="defer" else s.task)+extra
    flexible=max(0,limit-fixed-protected-kept-other)
    used=fixed+protected+other+study+task
    if used>limit:
        issues.append("over budget")
    if i>=s.deadline and study:
        issues.append("after deadline")
    baseline=ctx["points"].get(day)
    return dict(day=key,elapsed=elapsed,window=window,capacity=limit,fixed=fixed,protected=protected,
                existing=existing,kept=kept,other=other,task=task,study=study,proposed=study-kept,
                flexible=flexible,free=max(0,limit-used),over=max(0,used-limit),
                hard=sorted(set(issues)),preferred=limit-used>=s.spare,baseline=baseline,
                beyond=ctx["maxStudy"] is not None and study>ctx["maxStudy"])


def calculate(s,ctx,shock=None):
    linked=s.target is None
    goal=ctx["goal"] if linked else None
    if linked and (not goal or date.fromisoformat(s.start)+(s.length-1)*DAY >
                   ctx["today"]+goal["days"]*DAY):
        raise ValueError("weekly goal unavailable or period outside week")
    target=goal["target"] if linked else s.target
    observed=goal["progress"] if linked else 0
    rate=s.rate if s.rate is not None else ctx["rate"]
    ledger=[budget(s,ctx,i,shock) for i in range(s.length)]
    totals={k:sum(d[k] for d in ledger) for k in
            ("capacity","fixed","protected","kept","other","task","study","proposed","flexible","free","over")}
    due=sum(d["study"] for d in ledger[:s.deadline])
    cumulative=0
    for i,d in enumerate(ledger):
        if i<s.deadline:
            cumulative+=d["study"]
        d["progress"]=round(observed+cumulative*rate/100,2) if rate is not None else None
    completed=round(due*rate/100,2) if rate is not None else None
    shortfall=(max(0,round(target-observed-completed,2)) if completed is not None
               else 0 if observed>=target else None)
    violations=sum(len(d["hard"]) for d in ledger)
    expired=s.deadline==0 and observed<target
    return dict(days=ledger,totals=totals,rate=rate,target=target,observed=observed,
                due=due,completed=completed,shortfall=shortfall,expired=expired,
                minutesLeft=sum(1440-d["elapsed"] for d in ledger[:s.deadline]),
                feasible=not violations and not expired,violations=violations+int(expired),
                aligned=sum(d["preferred"] for d in ledger),deadline=s.deadline)
