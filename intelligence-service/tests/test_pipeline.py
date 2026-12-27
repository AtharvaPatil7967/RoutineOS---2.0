import unittest
from pathlib import Path

from pydantic import ValidationError
from app.features import compute
from app.pipeline import validate, normalize
from fixtures import batch, row
from dry_run import preview


class PipelineTest(unittest.TestCase):
    def test_timezone_cutoff(self):
        local = row(day="2026-02-01", zone="Asia/Kolkata", studyMinutes=7)
        result = compute(batch(rows=[local], zone="Asia/Kolkata"))
        self.assertEqual(result["end"], "2026-02-01")
        self.assertEqual(result["features"]["studyMinutes"], 7)
        self.assertEqual(compute(batch(rows=[local]))["accepted"], 0)

    def test_plan_alignment_and_unknown_inputs(self):
        plan = row("plan", studyHours=2, tasks=[dict(category="study", minutes=30, done=True)])
        result = compute(batch(rows=[plan, row("availability", minutes=0),
                                     row("preference", theme="system")]))
        self.assertEqual(result["accepted"], 3)
        self.assertEqual(result["issues"][0]["category"], "alignment")
        self.assertIsNone(result["features"]["planRatio"])

    def test_distance_without_duration(self):
        f = compute(batch(rows=[row(runKm=3.2), row(index=1, runKm=0), row(index=2)]))["features"]
        self.assertEqual(f["exerciseRate"], .5)
        self.assertIsNone(f["exerciseMinutes"])

    def test_contract(self):
        for args in [dict(asOf="2026-01-02"), dict(schemaVersion="2"), dict(zone="Mars/Test"),
                     dict(start="2026-02-30"), dict(start="1990-01-01")]:
            with self.assertRaises(ValidationError):
                batch(**args)

    def test_empty_and_zero(self):
        empty = compute(batch())
        self.assertEqual(empty["quality"]["tasks"][0]["status"], "NO DATA")
        self.assertIsNone(empty["features"]["studyMean7"])
        f = compute(batch(rows=[row(studyMinutes=0), row(index=2)]))["features"]
        self.assertEqual((f["studyMean7"], f["studyCount7"], f["missingDays"]), (0, 1, 28))
        self.assertIsNone(f["exerciseMinutes"])

    def test_duration(self):
        for h, m, expected in [(1, 60, 60), (1, 30, 90), (3.5, None, 210),
                               (None, 17, 17), (3, 210, 210), (0, 0, 0)]:
            self.assertEqual(compute(batch(rows=[row(studyMinutes=m,studyHours=h)]))
                             ["features"]["studyMinutes"], expected)

    def test_rejections(self):
        for record, category in [
                (row(studyMinutes=-1), "schema"), (row(units="seconds"), "schema"),
                (row(day="2026-02-30"), "date"), (row(zone="Asia/Kolkata"), "timezone"),
                (row(owner="another"), "ownership"), (row(source="imported"), "source"),
                (row("check", habit="missing", state="done"), "reference"),
                (row("goal", metric="RUN_KM", period="DAILY", target=-1), "schema"),
                (row(runMinutes=1000,workoutMinutes=500), "interval"),
                (row(day="2026-02-01"), "future"), ({"kind":"routine"}, "schema")]:
            result = compute(batch(rows=[record]))
            self.assertEqual(result["accepted"], 0)
            self.assertEqual(result["issues"][0]["category"], category)

    def test_conflicting_intervals(self):
        r = compute(batch(rows=[row(bedtime="23:00",wake="07:00",nightHours=6)]))
        self.assertEqual(r["quality"]["status"], "review")
        self.assertIsNone(r["features"]["sleepMinutes"])

    def test_duplicate_quarantine(self):
        result = compute(batch(rows=[row(),row(id="second")]))
        self.assertEqual(len(result["issues"]), 2)
        self.assertEqual(result["accepted"],0)

    def test_cutoff_before_dedup(self):
        base = batch(30)
        future = row(studyMinutes=999, knownAt="2026-02-01T00:00:00Z")
        plan = row("plan", day="2026-02-01", studyHours=7,tasks=[])
        modified = batch(rows=base.rows+[future,plan])
        a,b = compute(base), compute(modified)
        self.assertEqual(a["features"], b["features"])
        self.assertEqual(a["computationId"], b["computationId"])
        self.assertEqual(b["issues"][1]["severity"],"excluded")

    def test_historical_correction_and_repeatability(self):
        b = batch(10)
        v, _ = validate(b)
        self.assertEqual(normalize(v),normalize(validate(b)[0]))
        a = compute(b)
        self.assertEqual(a["computationId"], compute(b)["computationId"])
        b.rows[2]["studyMinutes"] += 70
        changed = compute(b)
        self.assertNotEqual(a["computationId"], changed["computationId"])
        self.assertAlmostEqual(changed["features"]["studyMean7"]-a["features"]["studyMean7"],10)

    def test_windows(self):
        f=compute(batch(31, rows=[row(index=i,studyMinutes=i) for i in range(31)]))["features"]
        self.assertEqual((f["studyMean7"],f["studyMean14"],f["studyMean30"]),(3,6.5,14.5))
        self.assertEqual(f["weekday"],6)
        self.assertTrue(f["weekend"])

    def test_planning_and_focus(self):
        result=compute(batch(rows=[row(studyMinutes=30),
            row("plan",studyHours=1,tasks=[dict(minutes=60,category="study",done=False)]),
            row("focus",minutes=25,state="complete"),row("focus",1,minutes=30,state="cancelled")]))
        f=result["features"]
        self.assertEqual((f["planRatio"],f["planDelta"],f["planMAE"],f["incomplete"]),(.5,-30,30,1))
        self.assertEqual((f["focusMinutes"],f["cancelled"],f["focusMean"]),(25,1,25))

    def test_habits(self):
        result=compute(batch(rows=[row("habit",6,weekdays=list(range(7)),paused=False),
            row("check",habit="habit6",state="done"),row("check",1,habit="habit6",state="missed")]))
        self.assertEqual(result["features"]["habitRate"],.5)
        self.assertEqual(result["features"]["habitMissing"],5)

    def test_goals_and_sleep(self):
        f=compute(batch(rows=[row(studyMinutes=60,bedtime="23:55",nightHours=7,napHours=.5),
            row(index=1,studyMinutes=30,bedtime="00:05"),
            row("goal",metric="STUDY_HOURS",period="WEEKLY",target=3.75),
            row("goal",1,metric="RUN_KM",period="DAILY",target=5)]))["features"]
        self.assertEqual(f["goals"]["WEEKLY_STUDY_HOURS"]["pace"],2.25)
        self.assertIsNone(f["goals"]["DAILY_RUN_KM"]["progress"])
        self.assertEqual((f["bedtimeShift"],f["sleepMinutes"]),(10,450))

    def test_quality_gate(self):
        b=batch(100)
        self.assertNotIn("CANDIDATE",str(compute(b)["quality"]))
        b.source="user-entered"
        for r in b.rows:
            r["source"]=b.source
        result=compute(b)
        self.assertEqual(result["featureVersion"],"1.0")
        self.assertEqual(len(result["quality"]["tasks"]),10)
        self.assertIn("CANDIDATE",result["quality"]["tasks"][0]["status"])
        for r in b.rows:
            r["studyMinutes"]=30
        self.assertNotIn("CANDIDATE",str(compute(b)["quality"]))

    def test_provenance(self):
        result=compute(batch(3))
        self.assertEqual(result["evidence"]["sources"],["routine2","routine1","routine0"])
        self.assertEqual(result["source"],"synthetic")
        self.assertEqual(result["evidence"]["kind"],"deterministic")

    def test_preview(self):
        path=Path(__file__).with_name("synthetic.csv")
        opts=dict(owner="fixture",zone="UTC",start="2026-01-01",as_of="2026-01-31T00:00:00Z")
        first=preview(path,**opts)
        self.assertEqual(first,preview(path,**opts))
        self.assertEqual([first[k] for k in ("accepted","rejected","zeroStudy","missingStudy","writes")],
                         [3,4,1,1,0])
