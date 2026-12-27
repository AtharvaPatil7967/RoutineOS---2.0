from datetime import timedelta
import hmac
import unittest
from unittest.mock import patch
from app.forecast_model import evaluate

from app.predict import Projection, SESSIONS, run, verify_model
from fixtures import END, batch, row, series
from test_support import worker


def projection(b,**kw):
    return Projection(**b.model_dump(),**kw)


class Inference(unittest.TestCase):
    def setUp(self):
        SESSIONS.clear()

    def test_stale_history_empty_and_time_bounds(self):
        self.assertEqual(run(projection(batch()))["state"],"NO_DATA")
        b = projection(series(80,"stable"))
        b.rows = b.rows[3:]
        self.assertEqual(run(b)["alerts"][0]["code"],"stale")
        b = projection(series(80,"stable"))
        for r in b.rows:
            r["knownAt"]=b.asOf
        out = run(b)
        self.assertEqual(out["matched"],0)
        self.assertTrue(all(p["band"] is None for p in out["daily"]))
        self.assertEqual([p["minutes"] for p in out["daily"]],[90]*3)

    def test_record_reconcile_and_invalidate(self):
        b = projection(series(100,"trend"))
        run(b,"issue")
        self.assertEqual(len(run(b,"issue")["history"]),3)
        b.asOf = (END+timedelta(days=3)).isoformat()+"T14:00:00Z"
        b.rows.append(row(index=-1,studyMinutes=0))
        out = run(b)
        self.assertEqual([r["status"] for r in out["history"]],["pending","expired","observed"])
        self.assertEqual(out["history"][-1]["actual"],0)
        b.rows[0]["studyMinutes"]=1
        self.assertEqual(run(b)["removed"],1)
        self.assertEqual(run(b)["history"],[])
        run(b,"issue")
        b.rows.pop(10)
        self.assertFalse(run(b)["history"])

    def test_model_scope_integrity_and_rollback(self):
        b = projection(series(300,"trend"))
        original = run(b,"train")
        record = SESSIONS[b.owner,b.source][1]
        self.assertTrue(verify_model(record,b))
        # Good mean error is insufficient when later interval coverage fails.
        self.assertEqual(original["model"]["status"],"VALIDATION_FAILED")
        self.assertFalse(run(b,"compare")["model"]["comparing"])
        # Exercise the access/rollback branch independently of the measured gate.
        SESSIONS.clear()
        def approved_fixture(rows):
            return dict(evaluate(rows), status="RESEARCH_ONLY")
        with patch("app.predict.evaluate",side_effect=approved_fixture):
            run(b,"train")
        record = SESSIONS[b.owner,b.source][1]
        self.assertEqual(run(b,"compare")["daily"],original["daily"])
        self.assertIsNotNone(run(b)["model"]["shadow"])
        self.assertIsNone(run(b,"rollback")["model"]["shadow"])
        other = b.model_copy(deep=True)
        other.owner="second"
        for r in other.rows:
            r["owner"]=other.owner
        self.assertIsNone(run(other)["model"])
        self.assertFalse(verify_model(record,other))
        record["artifact"]["intercept"]+=1
        self.assertTrue(run(b)["invalidated"])
        run(b,"train")
        b.rows.pop()
        self.assertIsNone(run(b)["model"])
        b.source="user-entered"
        for r in b.rows:
            r["source"]=b.source
        with self.assertRaises(ValueError):
            run(b,"train")

    def test_adherence_goal_and_rule_evidence(self):
        b = projection(series(50,"stable"),nextPlan=160,estimate=30)
        b.rows.extend(row("plan",index=i,studyHours=3 if i<=7 else 1,tasks=[]) for i in range(1,15))
        b.rows.append(row("goal",index=30,period="WEEKLY",metric="STUDY_HOURS",target=14))
        out=run(b)
        self.assertEqual(out["goal"]["required"],300)
        self.assertEqual(out["adherence"]["ratio"],.75)
        self.assertEqual(out["task"]["method"],"entered estimate")
        self.assertEqual([v["code"] for v in out["alerts"]],["plan gap","adherence drop","pace gap"])
        b.rows.append(row("goal",index=1,period="WEEKLY",metric="STUDY_HOURS",target=5))
        self.assertEqual(run(b)["goal"]["status"],"reached")

    def test_private_operation_grant(self):
        b=projection(series(30))
        with worker() as w:
            body=b.model_dump_json().encode()
            self.assertEqual(w.call("models/train",body)[0],403)
            grant=hmac.digest(w.key.encode(),b"forecast:train","sha256").hex()
            self.assertEqual(w.call("models/compare",body,grant=grant)[0],403)
            self.assertEqual(w.call("models/train",body,grant=grant)[0],200)
            self.assertEqual(w.call("predict/forecast",body,origin=True)[0],403)
            b.source="user-entered"
            self.assertEqual(w.call("models/train",b.model_dump_json().encode(),grant=grant)[0],403)
            self.assertEqual(w.call("predict/forecast",b.model_dump_json().encode())[0],422)
        self.assertNotIn(grant.encode(),w.log)
