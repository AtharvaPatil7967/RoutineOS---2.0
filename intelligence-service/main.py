"""Loopback by default. Hosted mode requires a TLS-terminating trusted ingress."""
from collections import deque
import time
import asyncio
import json
import hmac
import os
import re
import secrets

import uvicorn
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError

from app.contracts import Batch
from app import predict
from app.simulation import Experiment
from app.experiments import simulate
from app.optimization import Problem, generate
from app import lab
from app.features import VERSION, compute

LIMIT = 2_000_000
TOKEN = os.getenv("ROUTINEOS_COMPUTE_TOKEN", "")
MODE = os.getenv("ROUTINEOS_COMPUTE_MODE", "local")
HOSTED = MODE == "hosted"
HOST = os.getenv("ROUTINEOS_COMPUTE_HOST", "") if HOSTED else "127.0.0.1"
if MODE not in {"local", "hosted"} or (HOSTED and not re.fullmatch(
        r"[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.(onrender\.com|up\.railway\.app)", HOST)):
    raise SystemExit("Invalid compute origin.")
if HOSTED and any(os.getenv(k) for k in ("DATABASE_URL","DIRECT_URL","JWT_SECRET")):
    raise SystemExit("Worker must not receive application credentials.")
WINDOW = deque()
if not re.fullmatch("[0-9a-f]{64}", TOKEN) or len(set(TOKEN)) < 10:
    raise SystemExit("A random internal token is required.")
app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, redirect_slashes=False)


def error(status, code):
    return JSONResponse({"schemaVersion": "1", "error": code}, status_code=status)


@app.middleware("http")
async def authenticate(request: Request, call_next):
    key = request.headers.get("authorization", "").encode()
    if (request.headers.get("origin") is not None or request.headers.get("sec-fetch-site")
            or len(request.headers.getlist("authorization")) != 1
            or request.url.hostname != HOST
            or (HOSTED and (request.headers.get("host") != HOST
                or request.headers.getlist("x-forwarded-proto") != ["https"]))
            or not secrets.compare_digest(key, ("Bearer " + TOKEN).encode())):
        return error(403, "denied")
    if request.url.query:
        return error(400, "query")
    if HOSTED:
        now = time.monotonic()
        while WINDOW and WINDOW[0] <= now - 60:
            WINDOW.popleft()
        if len(WINDOW) >= 120:
            return error(429, "rate_limit")
        WINDOW.append(now)
    try:
        return await call_next(request)
    except Exception:
        return error(500, "computation_failed")


@app.get("/internal/v1/health")
@app.get("/internal/v1/readiness")
@app.get("/internal/v1/version")
async def status():
    return {"schemaVersion": "1", "featureVersion": VERSION, "status": "ready"}


@app.post("/internal/v1/predict/forecast")
@app.post("/internal/v1/predict/issue")
@app.post("/internal/v1/models/train")
@app.post("/internal/v1/models/compare")
@app.post("/internal/v1/models/rollback")
@app.post("/internal/v1/experiments/assign")
@app.post("/internal/v1/experiments/evaluate")
@app.post("/internal/v1/optimization/generate")
@app.post("/internal/v1/simulation/compare")
@app.post("/internal/v1/data/validate")
@app.post("/internal/v1/data/quality")
@app.post("/internal/v1/behavioral/profile")
@app.post("/internal/v1/features/build")
async def run(request: Request):
    path = request.url.path
    action = path.rsplit("/", 1)[-1]
    controlled = "/models/" in path
    if controlled:
        grant = hmac.digest(TOKEN.encode(), ("forecast:"+action).encode(), "sha256").hex()
        if not secrets.compare_digest(request.headers.get("x-model-grant","").encode(),grant.encode()):
            return error(403, "model_grant_required")
    if request.headers.get("content-type", "").split(";")[0] != "application/json":
        return error(415, "json_required")
    length = request.headers.get("content-length", "")
    if not length.isdecimal() or len(length) > 8 or int(length) > LIMIT:
        return error(413, "size")
    body = bytearray()
    try:
        async with asyncio.timeout(4):
            async for part in request.stream():
                if len(body) + len(part) > LIMIT:
                    return error(413, "size")
                body.extend(part)
        if path == "/internal/v1/experiments/assign":
            return lab.assign(lab.Design.model_validate(json.loads(body)))
        if path == "/internal/v1/experiments/evaluate":
            return lab.evaluate(lab.Trial.model_validate(json.loads(body)))
        if path == "/internal/v1/optimization/generate":
            return generate(Problem.model_validate(json.loads(body)))
        if path == "/internal/v1/simulation/compare":
            return simulate(Experiment.model_validate(json.loads(body)))
        if controlled or "/predict/" in path:
            projection = predict.Projection.model_validate(json.loads(body))
            if controlled and projection.source != "synthetic":
                return error(403, "research_only")
            return predict.run(projection, action)
        batch = Batch.model_validate(json.loads(body))
        return compute(batch, request.url.path.rsplit("/", 1)[-1])
    except TimeoutError:
        return error(408, "timeout")
    except (ValidationError, ValueError, RecursionError, OverflowError, UnicodeError):
        return error(422, "invalid_contract")


if __name__ == "__main__":
    port = int(os.environ["PORT"] if HOSTED else os.environ.get("ROUTINEOS_COMPUTE_PORT", "41840"))
    if not 1024 <= port <= 65535:
        raise SystemExit("Invalid local compute port.")
    server = uvicorn.Server(uvicorn.Config(app, host="0.0.0.0" if HOSTED else "127.0.0.1", port=port, workers=1, access_log=False,
                proxy_headers=False, log_level="warning", limit_concurrency=8,
                timeout_keep_alive=3, server_header=False))
    if os.getenv("ROUTINEOS_PARENT_PIPE") == "1":
        import sys
        import threading

        def watch_parent():
            sys.stdin.buffer.read(1)
            server.should_exit = True

        threading.Thread(target=watch_parent, daemon=True).start()
    server.run()
