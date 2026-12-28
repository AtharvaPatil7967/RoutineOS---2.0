"""Isolated TLS ingress on loopback. No provider access or permanent keys."""
from contextlib import contextmanager
from http.client import HTTPSConnection
import os
from pathlib import Path
import secrets
import shutil
import ssl
import subprocess
import sys
import tempfile
import time
import unittest

HOST = "fixture.up.railway.app"


@contextmanager
def tls_worker():
    openssl = shutil.which("openssl")
    if not openssl and os.name == "nt":
        openssl = r"C:\Program Files\Git\usr\bin\openssl.exe"
    if not openssl or not Path(openssl).is_file():
        raise unittest.SkipTest("Local OpenSSL is required for temporary test TLS")
    with tempfile.TemporaryDirectory() as folder:
        key = str(Path(folder) / "fixture.key")
        cert = str(Path(folder) / "fixture.crt")
        subprocess.run([openssl, "req", "-x509", "-newkey", "rsa:2048", "-nodes",
                        "-keyout", key, "-out", cert, "-days", "1", "-subj", "/CN=localhost",
                        "-addext", "subjectAltName=IP:127.0.0.1"], check=True, capture_output=True)
        token = secrets.token_hex(32)
        env = {k: os.environ[k] for k in ("SystemRoot", "WINDIR", "TEMP", "TMP", "PATH") if k in os.environ}
        env.update(ROUTINEOS_COMPUTE_MODE="hosted", ROUTINEOS_COMPUTE_TOKEN=token,
                   ROUTINEOS_COMPUTE_HOST=HOST)
        script = """
import socket,sys,uvicorn
from main import app
s=socket.socket()
s.bind(('127.0.0.1',0))
print(s.getsockname()[1],flush=True)
uvicorn.Server(uvicorn.Config(app, ssl_keyfile=sys.argv[1],ssl_certfile=sys.argv[2],
    log_level='error',access_log=False,proxy_headers=False)).run(sockets=[s])
"""
        proc = subprocess.Popen([sys.executable, "-B", "-c", script, key, cert],
            env=env, cwd=Path(__file__).resolve().parents[1], stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL)
        try:
            port = int(proc.stdout.readline())
            ctx = ssl.create_default_context(cafile=cert)

            def call(changes=None, path="readiness", body=None):
                conn = HTTPSConnection("127.0.0.1", port, timeout=5, context=ctx)
                headers = {"Authorization": "Bearer "+token, "Host": HOST,
                           "X-Forwarded-Proto": "https", "Content-Type": "application/json"}
                headers.update(changes or {})
                try:
                    conn.request("GET" if body is None else "POST", "/internal/v1/"+path, body, headers)
                    response = conn.getresponse()
                    response.read()
                    assert not response.getheader("Access-Control-Allow-Origin")
                    return response.status
                finally:
                    conn.close()

            for _ in range(50):
                try:
                    if call() == 200:
                        break
                except ConnectionRefusedError:
                    time.sleep(.05)
            else:
                raise AssertionError("worker startup failed")
            yield call
        finally:
            proc.terminate()
            proc.wait(timeout=8)
            proc.stdout.close()


class Hosted(unittest.TestCase):
    def test_origin_auth_tls_and_quota(self):
        with tls_worker() as call:
            for headers in ({"Origin": "https://unrelated.invalid"}, {"Authorization": ""},
                            {"Host": "other.onrender.com"}, {"X-Forwarded-Proto": "http"},
                            {"Sec-Fetch-Site": "same-origin"}):
                self.assertEqual(call(headers), 403)
            self.assertEqual(call(path="features/build", body=b"{}"), 422)
            self.assertEqual(call(path="models/train", body=b"{}"), 403)
            for _ in range(117):
                self.assertEqual(call(), 200)
            self.assertEqual(call(), 429)
