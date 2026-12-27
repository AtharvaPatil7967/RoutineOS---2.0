"""Synthetic loopback test harness. No inherited DB or provider environment."""
from contextlib import contextmanager
from http.client import HTTPConnection
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
import time


class Worker:
    def __init__(self):
        self.key = secrets.token_hex(32)
        with socket.socket() as probe:
            probe.bind(("127.0.0.1", 0))
            self.port = probe.getsockname()[1]

    def call(self, path, body=None, key=None, origin=False, grant=None):
        headers = {"Authorization": "Bearer " + (self.key if key is None else key)}
        if grant:
            headers["X-Model-Grant"] = grant
        if origin:
            headers["Origin"] = "http://127.0.0.1:41839"
        if body is not None:
            headers["Content-Type"] = "application/json"
        conn = HTTPConnection("127.0.0.1", self.port, timeout=6)
        try:
            conn.request("GET" if body is None else "POST", "/internal/v1/" + path, body, headers)
            res = conn.getresponse()
            return res.status, json.loads(res.read())
        finally:
            conn.close()


@contextmanager
def worker():
    w = Worker()
    env = {k: os.environ[k] for k in ("SystemRoot", "WINDIR", "TEMP", "TMP", "PATH") if k in os.environ}
    env.update(ROUTINEOS_COMPUTE_TOKEN=w.key, ROUTINEOS_COMPUTE_PORT=str(w.port), ROUTINEOS_PARENT_PIPE="1")
    start = time.perf_counter()
    proc = subprocess.Popen([sys.executable, "-B", "main.py"], cwd=Path(__file__).parent, env=env,
                            stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    try:
        for _ in range(200):
            if proc.poll() is not None:
                raise RuntimeError("worker startup")
            try:
                if w.call("readiness")[0] == 200:
                    break
            except OSError:
                time.sleep(.05)
        else:
            raise TimeoutError("worker startup")
        w.cold_ms = round(1000*(time.perf_counter()-start), 2)
        yield w
    finally:
        w.log = proc.communicate(timeout=12)[0]
        if proc.returncode != 0:
            raise RuntimeError("worker exit")
        with socket.socket() as probe:
            if probe.connect_ex(("127.0.0.1", w.port)) == 0:
                raise RuntimeError("listener survived shutdown")
