"""Read one explicitly selected synthetic CSV. No database connector or write mode."""
import argparse
import csv
import hashlib
import json
import math
from pathlib import Path
from app.contracts import Batch
from app.pipeline import normalize, validate

COLUMNS = {"date": "day", "study_minutes": "studyMinutes", "study_hours": "studyHours",
           "sleep_hours": "sleepHours", "run_km": "runKm", "workout_minutes": "workoutMinutes",
           "bedtime": "bedtime", "wake": "wake"}


def _validated_fixture(path: Path, *, owner: str, zone: str, start: str, as_of: str):
    if path.suffix.lower() != ".csv" or path.stat().st_size > 2_000_000:
        raise ValueError("Expected a bounded CSV.")
    content = path.read_bytes()
    checksum = hashlib.sha256(content).hexdigest()
    from io import StringIO
    reader = csv.DictReader(StringIO(content.decode("utf-8-sig"), newline=""), strict=True)
    header = reader.fieldnames or []
    if ("date" not in header or len(header) != len(set(header))
            or set(header) - COLUMNS.keys() or len(header) < 2):
        raise ValueError("Invalid columns.")
    rows = []
    for line, fields in enumerate(reader, 2):
        row = dict(kind="routine", owner=owner, zone=zone, knownAt=as_of,
                   source="synthetic", id=f"csv_{checksum[:24]}_{line}")
        for name, raw in fields.items():
            if name is None or raw is None:
                row["malformed"] = True
                continue
            value = raw.strip() or None
            if value is not None and name not in ("date", "bedtime", "wake"):
                try:
                    value = int(value) if name.endswith("minutes") else float(value)
                    if not math.isfinite(value):
                        raise ValueError()
                except (OverflowError, ValueError):
                    value = "invalid"
            row[COLUMNS[name]] = value
        rows.append(row)
        if len(rows) > 1100:
            raise ValueError("Row limit.")
    batch = Batch(schemaVersion="1", owner=owner, source="synthetic", zone=zone,
                  start=start, asOf=as_of, rows=rows)
    valid, issues = validate(batch)
    normalized = normalize(valid)
    return checksum, len(rows), normalized, issues


def preview(path: Path, *, owner: str, zone: str, start: str, as_of: str):
    checksum, count, normalized, issues = _validated_fixture(
        path, owner=owner, zone=zone, start=start, as_of=as_of)
    for issue in issues:
        issue["recordNumber"] = issue["index"] + 2
    return dict(fileHash=checksum, source="synthetic", inputRows=count,
                accepted=len(normalized), rejected=count-len(normalized), issues=issues,
                missingStudy=sum(r["study"] is None for r in normalized),
                zeroStudy=sum(r["study"] == 0 for r in normalized),
                canonicalHash=hashlib.sha256(json.dumps(normalized, sort_keys=True).encode()).hexdigest(),
                writes=0)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("path", type=Path)
    for opt in ["owner", "zone", "start", "as-of"]:
        parser.add_argument("--"+opt, required=True)
    parser.add_argument("--synthetic", required=True, action="store_true")
    args = vars(parser.parse_args())
    args.pop("synthetic")
    try:
        print(json.dumps(preview(**args)))
    except (OSError, ValueError, csv.Error):
        raise SystemExit("Preview rejected. Check file size, columns, encoding and period.") from None
