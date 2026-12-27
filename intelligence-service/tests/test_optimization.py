import unittest
from app.optimization import Problem, Interval, generate, validate, search, conflicts
from optimization_fixture import case
from test_support import worker


class Scheduler(unittest.TestCase):
    def test_fixed_and_protected(self):
        p = case()
        p.days[0].busy = [Interval(start=480,end=525), Interval(start=520,end=545)]
        self.assertEqual(generate(p)["status"], "INFEASIBLE")
        p.days[0].busy = []
        p.days[0].personal = 240
        self.assertTrue(conflicts(p))

    def test_deadlines(self):
        p = case(1,1,70)
        p.tasks[0].required = True
        self.assertIn("deadline", conflicts(p)[0])
        p.tasks[0].earliest = 1
        self.assertIn("deadline", conflicts(p)[0])

    def test_cycle(self):
        p = case(2)
        p.tasks[1].after = "T0"
        p.tasks[0].after = "T1"
        self.assertEqual(generate(p)["issues"], ["Circular dependencies"])

    def test_contract(self):
        for field, value in [("minutes",0),("minutes",-1),("after","other"),("priority",6)]:
            data = case().model_dump()
            data["tasks"][0][field] = value
            with self.assertRaises(ValueError):
                Problem.model_validate(data)
        with self.assertRaises(ValueError):
            case(51)

    def test_small_optimum(self):
        # A 60-minute priority 5 task competes with two priority 4 half hours.
        p = case(3,1,120)
        for t, duration, priority in zip(p.tasks, [60,30,30], [5,4,4]):
            t.minutes, t.priority = duration, priority
        result = generate(p)
        a,b = result["candidates"][0],result["candidates"][-1]
        self.assertEqual(a["metrics"]["priority"],5)
        self.assertEqual(result["attempts"][-1]["status"],"OPTIMAL")
        self.assertEqual((b["metrics"]["priority"], b["deferred"]),(8,["T0"]))

    def test_deterministic_and_timeout(self):
        p = case(25)
        self.assertEqual(generate(p),generate(p))
        self.assertEqual(search(p,"priority",True,seconds=0),(None,"UNKNOWN",True))
        self.assertEqual(search(case(2),"priority",True,node_limit=3)[1:],("FEASIBLE",True))

    def test_cross_day_dependencies(self):
        p = case(2,2,105)
        p.tasks[1].after = "T0"
        for t in p.tasks:
            t.required = True
        for c in generate(p)["candidates"]:
            self.assertEqual([r["day"] for r in c["rows"]],[0,1])
            self.assertFalse(validate(p,c["rows"]))

    def test_corrupt_answer(self):
        p = case(2,2,105)
        p.tasks[1].after = "T0"
        rows = generate(p)["candidates"][0]["rows"]
        for invalid in [rows*2, rows[::-1], rows[1:], [dict(rows[0],minutes=42)],
                        [dict(rows[0],day=1)], [rows[0],dict(rows[1],day=0)]]:
            self.assertTrue(validate(p,invalid))

    def test_clock(self):
        p = case(2,1,300,mode="clock")
        p.tasks[1].after = "T0"
        p.days[0].busy = [Interval(start=480,end=535)]
        rows = generate(p)["candidates"][0]["rows"]
        self.assertEqual([r["at"] for r in rows],[535,565])
        rows[1]["at"] = 550
        self.assertTrue(validate(p,rows))

    def test_no_remaining_capacity(self):
        p = case(4,1,60,event=dict(kind="loss",origin="confirmed",task=None,value=180))
        a = generate(p)["candidates"][0]
        self.assertEqual((len(a["deferred"]),a["metrics"]["unused"]),(4,[0]))
        p.tasks[2].required = True
        self.assertEqual(generate(p)["status"],"INFEASIBLE")

    def test_no_splitting(self):
        p = case(1,2,80)
        p.tasks[0].due = 1
        p.tasks[0].required = True
        self.assertFalse(conflicts(p))
        self.assertEqual(generate(p)["status"],"INFEASIBLE")

    def test_private(self):
        with worker() as w:
            body = case().model_dump_json().encode()
            path = "optimization/generate"
            self.assertEqual(w.call(path,body,key="wrong")[0],403)
            self.assertEqual(w.call(path,body,origin=True)[0],403)
            self.assertEqual(w.call(path,b"{}")[0],422)
            self.assertEqual(w.call(path,body)[1]["status"],"FEASIBLE")
