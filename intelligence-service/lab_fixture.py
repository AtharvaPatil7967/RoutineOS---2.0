"""Synthetic paired engineering cases."""
from app.lab import Design, Trial, calendar


def trial(n=8, difference=15, **kwargs):
    params = dict(version="8.0", owner="demo", source="synthetic", revision=1,
                  start="2026-01-05", pairs=n, gap=0, method="blocked", seed=17,
                  manual="", minimum=4, threshold=10, primary="study", secondary=None)
    d = Design(**{**params, **kwargs})
    rows = [dict(day=day, assigned=arm, followed=arm, deviation=False,
                 value=60+i//2+(difference if arm == "A" else 0), secondary=None)
            for i, (day, arm) in enumerate(calendar(d))]
    return Trial(design=d, rows=rows, closed="2026-12-31", interrupted=False,
                 late=False, state="completed")
