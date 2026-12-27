"""Wire contract 1. Civil dates never imply capture timestamps."""
from datetime import date, datetime
from typing import Annotated, Literal
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field, TypeAdapter, model_validator

Id = Annotated[str, Field(pattern=r"^[a-zA-Z0-9_-]{1,80}$")]
Minutes = Annotated[int, Field(ge=0, le=1440)]
Hours = Annotated[float, Field(ge=0, le=24)]
Clock = Annotated[str, Field(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]
Origin = Literal["synthetic", "user-entered", "imported"]
Day = Annotated[str, Field(pattern=r"^\d{4}-\d{2}-\d{2}$")]
Instant = Annotated[str, Field(pattern=r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,6})?Z$")]


class Contract(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, allow_inf_nan=False)


class Batch(Contract):
    schemaVersion: Literal["1"]
    owner: Id
    source: Origin
    zone: str = Field(min_length=1, max_length=64)
    start: Day
    asOf: Instant
    rows: list[dict] = Field(max_length=6000)

    @model_validator(mode="after")
    def bounds(self):
        try:
            span = (self.end - date.fromisoformat(self.start)).days
        except (ValueError, ZoneInfoNotFoundError, OSError):
            raise ValueError("date or zone") from None
        if not 0 <= span < 1100:
            raise ValueError("window")
        return self

    @property
    def end(self):
        return datetime.fromisoformat(self.asOf).astimezone(ZoneInfo(self.zone)).date()


class Record(Contract):
    id: Id
    owner: Id
    source: Origin
    day: Day
    knownAt: Instant
    zone: str = Field(max_length=64)


class Routine(Record):
    kind: Literal["routine"]
    status: Literal["COMPLETED", "PARTIALLY_COMPLETED", "MISSED", "PLANNED"] = "COMPLETED"
    studyMinutes: Minutes | None = None
    studyHours: Hours | None = None
    subjectKey: Id | None = None
    sleepHours: Hours | None = None
    nightHours: Hours | None = None
    napHours: Hours | None = None
    bedtime: Clock | None = None
    wake: Clock | None = None
    runKm: float | None = Field(default=None, ge=0, le=10000)
    runMinutes: Minutes | None = None
    workoutMinutes: Minutes | None = None
    hobby: bool | None = None


class Task(Contract):
    minutes: int = Field(gt=0, le=480)
    done: bool
    category: Literal["study", "exercise", "break", "personal"]


class Plan(Record):
    kind: Literal["plan"]
    studyHours: Hours | None = None
    tasks: list[Task] = Field(max_length=16)


class Habit(Record):
    kind: Literal["habit"]
    weekdays: list[Annotated[int, Field(ge=0, le=6)]] = Field(min_length=1, max_length=7)
    paused: bool


class Check(Record):
    kind: Literal["check"]
    habit: Id
    state: Literal["done", "missed"]


class Focus(Record):
    kind: Literal["focus"]
    minutes: int = Field(gt=0, le=1440)
    state: Literal["complete", "cancelled", "running", "paused"]


class Goal(Record):
    kind: Literal["goal"]
    metric: Literal["STUDY_HOURS", "RUN_KM", "WORKOUT_MINUTES", "SLEEP_HOURS", "HOBBY_DAYS"]
    period: Literal["DAILY", "WEEKLY", "MONTHLY"]
    target: float = Field(gt=0)


class Budget(Record):
    kind: Literal["availability"]
    minutes: Minutes


class Preference(Record):
    kind: Literal["preference"]
    theme: Literal["system", "light", "dark"]


row_adapter = TypeAdapter(Annotated[
    Routine | Plan | Habit | Check | Focus | Goal | Budget | Preference,
    Field(discriminator="kind")
])
