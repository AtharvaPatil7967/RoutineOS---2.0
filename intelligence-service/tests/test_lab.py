import unittest
from app.lab import Trial, assign, calendar, evaluate, randomization
from lab_fixture import trial
from test_support import worker


class Paired(unittest.TestCase):
    def test_assignment(self):
        d = trial(gap=1).design
        self.assertEqual(calendar(d), calendar(d))
        self.assertEqual(calendar(d)[1], ("2026-01-07","A"))
        self.assertEqual("".join(a for _,a in calendar(d)), "BABABABAABBAABAB")
        self.assertNotEqual(assign(d), assign(trial(seed=42).design))

    def test_positive_and_negative(self):
        for effect,arm in [(15,"A"),(-15,"B")]:
            r = evaluate(trial(difference=effect))
            self.assertEqual(r["effect"],effect)
            self.assertEqual(r["b"]["mean"],63.5)
            self.assertEqual(r["test"]["p"],2/256)
            self.assertEqual(r["review"],arm)

    def test_null_and_practical(self):
        for effect in (0, 1):
            r = evaluate(trial(difference=effect))
            self.assertEqual(r["status"],"INCONCLUSIVE")
            self.assertIsNone(r["review"])

    def test_missing(self):
        t = trial()
        t.rows[0].value = None
        r = evaluate(t)
        self.assertEqual((r["b"]["n"], r["b"]["missing"],r["b"]["mean"]),(7,1,64))
        self.assertIsNone(r["test"])
        for row in t.rows:
            row.value = None
        self.assertEqual(evaluate(t)["status"],"NO_RESULTS")
        t.rows[0].value = 0
        r = evaluate(t)
        self.assertEqual((r["status"],r["b"]["mean"]),("INSUFFICIENT_OBSERVATIONS",0))

    def test_nonadherence(self):
        for followed in ("other", "A", None):
            t = trial()
            t.rows[0].followed = followed
            r = evaluate(t)
            self.assertEqual((r["effect"],r["b"]["adhered"],r["b"]["exploratory"]),(15,7,64))
            self.assertIsNone(r["test"])

    def test_protocol(self):
        for field in ("late","interrupted","deviation"):
            t = trial()
            setattr(t.rows[0] if field=="deviation" else t,field,True)
            self.assertEqual(evaluate(t)["status"],"PROTOCOL_LIMITATIONS")

    def test_drift_and_carryover(self):
        for pattern in ("drift","carry"):
            t = trial()
            for i,r in enumerate(t.rows):
                r.value = i*15 if pattern=="drift" else 60+30*(i%2 and t.rows[i-1].assigned=="B")
            self.assertEqual(evaluate(t)["status"],"PROTOCOL_LIMITATIONS")

    def test_descriptive_only(self):
        for t in (trial(method="crossover"), trial(method="manual",manual="A"*8+"B"*8)):
            self.assertEqual(evaluate(t)["status"],"DESCRIPTIVE_RESULTS")
            self.assertIsNone(evaluate(t)["test"])

    def test_invalid_protocol(self):
        for fields in [dict(minimum=9),dict(method="manual",manual="A"*16),dict(manual="AB"),
                       dict(secondary="study"),dict(threshold=0),dict(gap=2),dict(pairs=29)]:
            with self.assertRaises(ValueError):
                trial(**fields)

    def test_no_interim_or_tampering(self):
        for change in ("assignment","date","duplicate","early","cancel","outcome"):
            data = trial().model_dump()
            rows = data["rows"]
            if change=="assignment": rows[0]["assigned"]="A"
            if change=="date": rows[1]["day"]=rows[0]["day"]
            if change=="duplicate": rows.append(rows[0])
            if change=="early": data["closed"]=rows[-1]["day"]
            if change=="cancel": data["state"]="cancelled"
            if change=="outcome": rows[0]["value"]=1441
            with self.assertRaises(ValueError):
                Trial.model_validate(data)

    def test_sampled_and_exact(self):
        self.assertEqual(randomization([1,2,3])["p"],0.25)
        r = evaluate(trial(28))
        self.assertEqual(r["test"]["draws"],8192)
        self.assertEqual(r,evaluate(trial(28)))

    def test_service(self):
        t = trial()
        with worker() as w:
            for path, obj in [("assign",t.design),("evaluate",t)]:
                url = "experiments/"+path
                body = obj.model_dump_json().encode()
                self.assertEqual(w.call(url,body,key="bad")[0],403)
                self.assertEqual(w.call(url,body,origin=True)[0],403)
                self.assertEqual(w.call(url,b"{}")[0],422)
                self.assertEqual(w.call(url,body)[1]["owner"],"demo")
