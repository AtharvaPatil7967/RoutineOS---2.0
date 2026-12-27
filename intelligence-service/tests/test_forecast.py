import unittest
from dataclasses import replace
from fixtures import batch, row, series
from app.forecast_data import daily, records, study_rows, weekly, interval, errors
from app.forecast_model import evaluate, fit, infer, calibration_audit, empirical
from app.forecast_rules import duration


def samples(b):
    return list(daily(b, study_rows(records(b)), (1,)))


class ForecastTraining(unittest.TestCase):
    def test_late_correction_and_future_label(self):
        b = series(100, "seasonal")
        original = samples(b)
        b.rows[0]["studyMinutes"] = 1200
        revised = samples(b)
        self.assertEqual(original[-2].x, revised[-2].x)
        self.assertNotEqual(original[-2].actual, revised[-2].actual)
        b.rows[15]["knownAt"] = b.asOf
        recent = samples(b)
        self.assertNotIn("routine15",recent[-2].refs)
        self.assertIn("routine15",recent[-1].refs)
        self.assertTrue(all(r.label_id not in r.refs for r in recent))
        with self.assertRaises(ValueError):
            list(daily(b,{},(4,)))

    def test_zero_missing_and_baselines(self):
        rows = [row(index=i,studyMinutes=i) for i in range(28)]
        sample = samples(batch(rows=rows))[-1]
        self.assertEqual(sample.baselines,dict(mean=13.5, median=13.5, rolling=13.5, weekday=16.5))
        rows[0]["studyMinutes"] = None
        self.assertIsNone(samples(batch(rows=rows))[-2].actual)
        rows[1]["studyMinutes"] = -1
        with self.assertRaises(ValueError):
            samples(batch(rows=rows))

    def test_weekly_prefix_and_missing(self):
        b = series(80,"stable")
        week = list(weekly(b,study_rows(records(b))))[0]
        self.assertEqual(week["observed"],6*90)
        self.assertEqual(week["recent"],630)
        self.assertEqual(week["historical"],630)
        b.rows.pop(1)
        self.assertNotEqual(list(weekly(b,study_rows(records(b))))[0]["origin"],b.end)

    def test_train_only_and_purged_boundaries(self):
        b = series(260,"trend")
        for h in (1,2,3):
            rows = [e for e in daily(b,study_rows(records(b)),(h,)) if e.actual is not None]
            r = evaluate(rows)
            for fold in r["folds"]+[r["calibration"],r["test"]]:
                self.assertLessEqual(fold["last"], fold["cutoff"])
                self.assertLess(fold["cutoff"],fold["first"])
            altered = evaluate(rows[:-1]+[replace(rows[-1],actual=1440)])
            for key in ("artifact","validation","baseline"):
                self.assertEqual(r[key],altered[key])
            self.assertNotEqual(r["candidate"],altered["candidate"])
            for change in (dict(owner="other"),dict(source="user-entered"),dict(actual=-1)):
                with self.assertRaises(ValueError):
                    evaluate(rows[:-1]+[replace(rows[-1],**change)])

    def test_fixed_penalty_and_rejection(self):
        stable = samples(series(200,"stable"))[:-1]
        self.assertEqual(evaluate(stable)["status"],"BASELINE_AVAILABLE")
        self.assertEqual(infer(fit(stable),stable[-1].x),90)
        self.assertEqual(evaluate(samples(series(260,"seasonal"))[:-1])["status"],"VALIDATION_FAILED")
        self.assertEqual(errors([(1,4),(2,6)])["mae"],3.5)
        self.assertEqual(errors([(1,4),(2,6)])["rmse"],3.536)

    def test_interval_and_calibration(self):
        self.assertIsNone(interval([(1,2)]*39,1))
        r = interval([(4,2)]*20+[(0,3)]*20,1)
        self.assertEqual((r["lower"],r["upper"],r["coverage"]),(0,3,0))
        self.assertIsNone(empirical([True]*99+[False]))
        self.assertIsNone(calibration_audit([(True,.99)]*99+[(False,.99)]))
        self.assertEqual(calibration_audit([(True,.75),(False,.25)]*20)["brier"],.0625)
        with self.assertRaises(ValueError):
            calibration_audit([(1,2)])

    def test_task_fallback(self):
        labels=[("read",15)]*15+[("write",35)]*3
        self.assertEqual(duration("write",labels,20)["method"],"entered estimate")
        self.assertEqual(duration("write",labels,comparable=True)["method"],"global median")
        self.assertEqual(duration("read",labels)["minutes"],15)
        self.assertIsNone(duration("write",labels)["minutes"])
        with self.assertRaises(ValueError):
            duration("read",[("read",-1)])
