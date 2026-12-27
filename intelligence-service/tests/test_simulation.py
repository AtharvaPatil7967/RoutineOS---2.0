import unittest
from fixtures import batch, row, series
from scenario_fixture import example
from app.simulation import Planned
from app.experiments import simulate
from test_support import worker


def run(**kw):
    return simulate(example(**kw))["results"][0]


class Budget(unittest.TestCase):
    def test_hand_calculation_and_no_invented_rate(self):
        b=run()["base"]
        self.assertEqual([b["totals"][k] for k in ("capacity","study","free","protected")],[960,240,300,240])
        self.assertEqual((b["completed"],b["shortfall"],b["aligned"]),(180,20,2))
        self.assertIsNone(run(rate=None)["base"]["completed"])
        self.assertEqual(run(rate=0)["base"]["completed"],0)
        self.assertFalse(run(available=100)["base"]["feasible"])
        self.assertEqual(run(available=100)["base"]["totals"]["over"],460)

    def test_overlap_union_and_task_window(self):
        def block(k,t,n):
            return dict(kind=k,at=t,minutes=n,offset=0)
        b=run(blocks=[block("fixed",540,100),block("fixed",600,90),
                      block("task",630,40),block("study",405,35)])["base"]
        self.assertEqual(b["days"][0]["fixed"],210)
        self.assertEqual(b["days"][0]["hard"],["fixed conflict","outside window","over budget","overlap"]
        )
        self.assertEqual(b["days"][0]["over"],75)

    def test_cutoff_boundary_and_overnight(self):
        day="2026-01-31"
        b=batch(asOf=day+"T15:30:10Z")
        d=run(b=b,start=day)["base"]["days"][0]
        self.assertEqual((d["elapsed"],d["capacity"]),(931,209))
        self.assertEqual(run(start=day)["base"]["days"][0]["capacity"],0)
        with self.assertRaises(ValueError):
            example(blocks=[dict(kind="fixed",offset=0,at=1420,minutes=30)])
        with self.assertRaises(ValueError):
            run(b=batch(zone="Asia/Kolkata"))

    def test_schema_and_bounds(self):
        for kw in [dict(days=[0,0]),dict(start="2026-01-30"),dict(length=8),dict(available=-1),
                   dict(study=1441),dict(iterations=5001),dict(rate=101),dict(low=80,high=75),
                   dict(opening=700,closing=550),dict(days=[2]),dict(deadline=3)]:
            with self.assertRaises(ValueError):
                example(**kw)
        self.assertTrue(run(deadline=0)["base"]["expired"])

    def test_plans_and_protection(self):
        exp=example(start="2026-01-31",b=batch(rows=[row(studyMinutes=60)]))
        exp.plans=[Planned(day="2026-01-31",study=135,other=10,rest=200)]
        b=simulate(exp)["results"][0]["base"]["days"][0]
        self.assertEqual((b["kept"],b["protected"],b["study"]),(75,230,195))
        exp.proposals[0].policy="replace"
        self.assertEqual(simulate(exp)["results"][0]["base"]["days"][0]["study"],120)

    def test_weekly_goal_and_baseline_horizon(self):
        b=series(100,"stable")
        b.rows.append(row("goal",index=20,period="WEEKLY",metric="STUDY_HOURS",target=5))
        r=run(b=b,target=None,length=1,deadline=1,days=[0],rate=None)["base"]
        self.assertEqual((r["observed"],r["shortfall"]),(540,0))
        with self.assertRaises(ValueError):
            run(b=b,target=None)
        days=run(b=b,length=7)["base"]["days"]
        self.assertEqual([v["baseline"] for v in days],[90,90,90,None,None,None,None])
        self.assertTrue(days[0]["beyond"])
        self.assertIsNone(run(b=batch(2))["base"]["days"][0]["baseline"])


class Experiments(unittest.TestCase):
    def test_reproducibility_and_abstention(self):
        a=dict(low=60,high=80,iterations=500,seed=45)
        result=run(**a)["uncertainty"]
        self.assertEqual(result,run(**a)["uncertainty"])
        self.assertNotEqual(result,run(**dict(a,seed=43))["uncertainty"])
        self.assertEqual(result["hits"],0)
        self.assertTrue(144<=result["study"]["p10"]<=result["study"]["p90"]<=192)
        self.assertIsNone(run(iterations=100)["uncertainty"])
        self.assertIsNone(run(**a,available=10)["uncertainty"])

    def test_history_eligibility(self):
        b=series(30,"stable")
        b.rows.extend(row("plan",index=i,studyHours=2,tasks=[]) for i in range(1,8))
        self.assertEqual(run(b=b,rate=None)["base"]["completed"],180)
        b.rows.pop()
        self.assertIsNone(run(b=b,rate=None)["base"]["completed"])

    def test_one_at_a_time(self):
        for axis,change,delta in [("study",30,45),("days",-1,-90),("rate",10,24),
                                  ("task",20,0),("fixed",20,0),("available",-20,0),("target",20,0)]:
            v=run(axis=axis,change=change)["sensitivity"]
            self.assertEqual(v["result"]["change"],delta)
        self.assertIsNone(run(axis="days",change=1)["sensitivity"])

    def test_shocks_do_not_rewrite_inputs(self):
        for shock,free,gap in [("loss",180,20),("day",150,20),("session",420,110),
                               ("commitment",180,20),("defer",330,20),("deadline",300,110)]:
            e=example(shock=shock)
            before=e.model_dump_json()
            v=simulate(e)["results"][0]["disruption"]
            self.assertEqual((v["free"],v["shortfall"]),(free,gap))
            self.assertEqual(e.model_dump_json(),before)

    def test_comparable_scope_and_owner(self):
        a=example()
        a.proposals.extend([a.proposals[0].model_copy(update=dict(key="B",study=60)),
                            a.proposals[0].model_copy(update=dict(key="C",target=210))])
        self.assertEqual([r["comparable"] for r in simulate(a)["results"]],[True,True,False])
        a.batch.rows.append(row(owner="other",studyMinutes=90))
        with self.assertRaises(ValueError):
            simulate(a)

    def test_authentication(self):
        path="simulation/compare"
        payload=example().model_dump_json().encode()
        with worker() as w:
            self.assertEqual(w.call(path,payload,key="bad")[0],403)
            self.assertEqual(w.call(path,payload,origin=True)[0],403)
            self.assertEqual(w.call(path,b"{}")[0],422)
            self.assertEqual(w.call(path,payload)[1]["version"],"6.0")
