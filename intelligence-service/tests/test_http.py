import unittest
from fixtures import batch
from test_support import worker


class ServiceTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.context = worker()
        cls.worker = cls.context.__enter__()

    @classmethod
    def tearDownClass(cls):
        cls.context.__exit__(None, None, None)
        if b"private-text" in cls.worker.log or cls.worker.key.encode() in cls.worker.log:
            raise AssertionError("sensitive log output")

    def test_checks(self):
        for path in ("health","readiness","version"):
            code, info = self.worker.call(path)
            self.assertEqual((code,info["schemaVersion"],info["featureVersion"]),(200,"1","1.0"))

    def test_authentication_and_browser(self):
        for key in ("","bad-token"):
            self.assertEqual(self.worker.call("features/build",b"{}",key=key)[0],403)
        self.assertEqual(self.worker.call("features/build",b"{}",origin=True)[0],403)

    def test_size(self):
        self.assertEqual(self.worker.call("features/build",b"x"*2_000_001)[0],413)

    def test_private_error(self):
        code, data = self.worker.call("features/build", b'{"private-text":true}')
        self.assertEqual(code,422)
        self.assertNotIn("private-text",str(data))

    def test_contract(self):
        fixture = batch(30)
        for path in ("features/build","data/quality","data/validate"):
            code, data = self.worker.call(path,fixture.model_dump_json().encode())
            self.assertEqual((code,data["accepted"],data["status"]),(200,30,"ok"))
            self.assertEqual("features" in data, path=="features/build")

    def test_rejection_is_sanitized(self):
        fixture=batch(1)
        fixture.rows[0]["notes"]="private-text"
        code,data=self.worker.call("features/build",fixture.model_dump_json().encode())
        self.assertEqual((code,data["status"],data["accepted"]),(200,"invalid",0))
        self.assertNotIn("private-text",str(data))
