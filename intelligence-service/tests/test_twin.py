import unittest
from copy import deepcopy
from fixtures import batch, row
from app.features import compute
from app.patterns import spearman
from test_support import worker


def twin(*rows, **options):
    return compute(batch(rows=list(rows), **options), "profile")["twin"]


def by_id(items):
    return {m["id"]: m for m in items}


class ProfileTests(unittest.TestCase):
    def test_empty_and_unsupported(self):
        t = twin()
        self.assertEqual(t["state"], "empty")
        self.assertTrue(all(m["value"] is None for m in t["metrics"]))
        m = by_id(twin(row(studyMinutes=0))["metrics"])
        self.assertEqual((m["study.mean"]["value"], m["study.mean"]["n"]), (0, 1))
        self.assertEqual(m["study.spread"]["state"], "insufficient")
        for key in ("plan.task", "return", "goal.none"):
            self.assertIsNone(m[key]["value"])

    def test_location_spread_and_missing(self):
        data = [row(index=i, studyMinutes=v, subjectKey="A") for i, v in enumerate([0, 30, None, 90])]
        t = twin(*data)
        m = by_id(t["metrics"])
        self.assertEqual([m["study."+k]["value"] for k in ("mean", "median", "spread", "active")],
                         [40, 30, 37.42, 66.67])
        self.assertEqual(m["subject.A"]["value"], 120)
        self.assertEqual(m["study.mean"]["refs"], [0, 2, 3])
        self.assertEqual(t["trend"][-1]["value"], 0)
        self.assertIsNone(t["trend"][-3]["value"])
        self.assertIsNone(t["trend"][-1]["mean"])

    def test_roll_and_revision(self):
        b = batch(8)
        for i, r in enumerate(b.rows):
            r["studyMinutes"] = i*10
        before = compute(b, "profile")
        self.assertEqual(before["twin"]["trend"][-1]["mean"], 30)
        self.assertEqual(before["twin"]["trend"][-2]["mean"], 40)
        b.rows.reverse()
        again = compute(b, "profile")
        self.assertEqual(before["computationId"], again["computationId"])
        self.assertEqual(before["twin"]["metrics"], again["twin"]["metrics"])
        b.rows[-1]["studyMinutes"] = 90
        edited = compute(b, "profile")
        self.assertNotEqual(edited["computationId"], before["computationId"])
        b.rows.pop()
        self.assertIsNone(compute(b, "profile")["twin"]["trend"][-1]["value"])
        self.assertEqual(twin(row(index=9, studyMinutes=1))["state"], "stale")

    def test_sleep_overnight_and_warning_quarantine(self):
        valid = row(bedtime="23:30", wake="06:48", nightHours=7.3, napHours=.8, sleepHours=8.1)
        bad = row(index=1, bedtime="23:00", wake="07:00", nightHours=7, sleepHours=7, studyMinutes=0)
        data = deepcopy([valid, bad])
        t = compute(batch(rows=data), "profile")
        self.assertEqual(t["quality"]["status"], "review")
        m = by_id(t["twin"]["metrics"])
        self.assertEqual((m["sleep.mean"]["value"], m["sleep.mean"]["n"]), (486, 1))
        self.assertEqual(m["study.mean"]["value"], 0)
        self.assertEqual(data, [valid, bad])
        invalid = twin(row(sleepHours=28))
        self.assertEqual(invalid["state"], "invalid")
        self.assertIsNone(by_id(twin(row(nightHours=6, napHours=1, sleepHours=8))["metrics"])["sleep.mean"]["value"])

    def test_partial_sleep_clocks_and_zone_boundary(self):
        t = twin(row(bedtime="23:55", sleepHours=8), row(index=1, bedtime="00:10"),
                 row(index=2, wake="07:00"))
        m = by_id(t["metrics"])
        self.assertEqual(m["sleep.bedtime"]["value"], 15)
        self.assertIsNone(m["sleep.wake"]["value"])
        self.assertEqual(m["sleep.mean"]["n"], 1)
        local = row(zone="Asia/Kolkata", day="2026-02-01", sleepHours=6)
        self.assertEqual(twin(local, zone="Asia/Kolkata")["trend"][-1]["day"], "2026-02-01")
        self.assertEqual(twin(local, zone="Asia/Kolkata", asOf="2026-01-31T18:29:59Z")["state"], "invalid")

    def test_habits_plans_and_sessions(self):
        t = twin(row(studyMinutes=30), row("plan", studyHours=1, tasks=[]),
                 row("habit", 6, id="h", weekdays=list(range(7)), paused=False),
                 *[row("check", i, state="done" if i != 3 else "missed", habit="h") for i in (0, 1, 3, 5)],
                 row("focus", minutes=25, state="complete"), row("focus", 1, minutes=40, state="cancelled"),
                 row("focus", 2, minutes=5, state="running"))
        m = by_id(t["metrics"])
        self.assertEqual([m[k]["value"] for k in ("habit.h.run", "habit.rate", "habit.missing",
                         "plan.delta", "plan.met", "focus.rate", "focus.total")], [2, 75, 3, -30, 0, 50, 25])
        self.assertEqual(len(m["plan.delta"]["refs"]), 2)

    def test_goal_periods(self):
        target = row("goal", 10, target=1, metric="STUDY_HOURS", period="DAILY")
        m = by_id(twin(target, row(studyMinutes=15), row(index=1, studyMinutes=60),
                       row(index=2, studyMinutes=0), row(index=3))["metrics"])
        self.assertEqual([m["goal.DAILY_STUDY_HOURS."+k]["value"] for k in
                          ("progress", "remaining", "history")], [.25, .75, 50])
        self.assertEqual(m["goal.DAILY_STUDY_HOURS.history"]["n"], 2)


class PatternTests(unittest.TestCase):
    def test_known_coefficients_and_constants(self):
        self.assertEqual(spearman([(0, 1), (0, 1), (2, 3)]), 1)
        self.assertEqual(spearman([(0, 2), (1, 1), (2, 0)]), -1)
        self.assertEqual(spearman(list(enumerate([2, 4, 1, 3]))), 0)
        self.assertIsNone(spearman([(1, 2), (1, 3)]))

    def test_association_gates_and_evidence(self):
        rows = [row(index=i, studyMinutes=i, sleepHours=6+i/60, workoutMinutes=30-i) for i in range(30)]
        findings = by_id(twin(*rows)["findings"])
        self.assertEqual(len(findings), 11)
        self.assertEqual(findings["exerciseStudy"]["effect"], -1)
        self.assertEqual(findings["sleepStudy"]["category"], "association")
        self.assertEqual(findings["sleepStudy"]["refs"], list(range(30)))
        self.assertEqual(by_id(twin(*rows[:19])["findings"])["sleepStudy"]["category"], "insufficient")
        for r in rows:
            r["sleepHours"] = 7
        self.assertEqual(by_id(twin(*rows)["findings"])["sleepStudy"]["category"], "inconclusive")

    def test_comparable_weeks_and_negligible_effects(self):
        data = [row(index=i, studyMinutes=90 if i <= 7 else 30) for i in range(1, 15)]
        findings = by_id(twin(*data)["findings"])
        self.assertEqual(findings["study"]["effect"], 60)
        self.assertIn("60 min higher", findings["study"]["statement"])
        self.assertEqual(findings["variation"]["category"], "inconclusive")
        self.assertEqual(by_id(twin(*data[:10])["findings"])["study"]["category"], "insufficient")

    def test_weekday_support(self):
        from datetime import date
        data = [row(index=i) for i in range(30)]
        for r in data:
            r["studyMinutes"] = 75 if date.fromisoformat(r["day"]).weekday() < 5 else 30
        f = by_id(twin(*data)["findings"])["weekpart"]
        self.assertEqual((f["effect"], f["category"]), (45, "difference"))
        self.assertEqual(sum(g["n"] for g in f["groups"]), 30)
        self.assertIn("Weekdays", f["statement"])


class TwinHTTP(unittest.TestCase):
    def test_private_route(self):
        path = "behavioral/profile"
        b = batch(30)
        with worker() as w:
            data = b.model_dump_json().encode()
            self.assertEqual(w.call(path, data, key="wrong")[0], 403)
            self.assertEqual(w.call(path, data, origin=True)[0], 403)
            self.assertEqual(w.call(path, b"{}")[0], 422)
            self.assertEqual(w.call(path, b"X"*2000001)[0], 413)
            code, result = w.call(path, data)
            self.assertEqual((code, result["twin"]["version"]), (200, "4.0.0"))
            b.rows[0]["owner"] = "another"
            result = w.call(path, b.model_dump_json().encode())[1]
            self.assertEqual(result["twin"]["state"], "invalid")
            self.assertEqual(len(result["twin"]["sources"]), 29)
        self.assertNotIn(w.key.encode(), w.log)
