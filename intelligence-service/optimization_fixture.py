"""Synthetic scheduling cases. No real records."""
from app.optimization import Problem


def case(n=10, size=3, capacity=240, **kwargs):
    day = dict(start=480, end=1080, available=capacity, rest=30, personal=15,
               fixed=15, reserved=0, busy=[], slots=16, room=1440)
    tasks = [dict(id=f"T{i}", kind="exercise" if i % 3 == 0 else "study",
                  minutes=30+15*(i % 4), priority=1+(i*3)%5, required=False,
                  original=i % size, earliest=0, due=i % size, after=None, favorite=i % 4 == 0)
             for i in range(n)]
    fields = dict(version="7.0", owner="synthetic", revision="snapshot", source="synthetic",
                  start="2026-12-19", mode="duration", days=[day]*size, tasks=tasks, event=None,
                  target=180, period=size, rate=75, preference="early")
    return Problem(**{**fields, **kwargs})
