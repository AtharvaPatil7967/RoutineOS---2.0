from app.simulation import Experiment
from fixtures import batch
from datetime import timedelta


def example(b=None, **changes):
    b=b or batch()
    s=dict(key="A",start=(b.end+timedelta(days=1)).isoformat(),length=2,deadline=2,
           study=120,days=[0,1],policy="add",rate=75,available=480,
           opening=480,closing=1140,fixed=60,rest=90,personal=30,task=30,category="projects",
           spare=120,blocks=[],target=200,low=None,high=None,iterations=0,seed=42,
           axis="study",change=30,shock="loss",loss=120)
    return Experiment(version="6.0",batch=b,plans=[],proposals=[dict(s,**changes)])
