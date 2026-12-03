"""Publish the verified record-1426 evaluation in cell- and time-oriented layouts."""

import argparse
import hashlib
import json
import math
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

from traffic_forecasting.export.research import validate_research

ROOT = Path(__file__).resolve().parents[1]
SOURCE_SHA256 = "3a1efb49a7d13802ff7435bf68279f86f0b99fd43ec2082775db49128190c64d"
ARCHIVE_SHA256 = "99e04d6e7ca815022c0633f23f30965386cf7c6d78ac80d7d27eddb5383bfaac"
GRID_STEPS = 6


def write(path, value, *, compact=False):
    path.write_text(
        json.dumps(
            value,
            allow_nan=False,
            indent=None if compact else 2,
            separators=(",", ":") if compact else None,
        )
        + "\n",
        encoding="utf-8",
    )


def json_values(column):
    return [value if math.isfinite(value) else None for value in column.tolist()]


def build(source, destination):
    with source.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != SOURCE_SHA256:
            raise ValueError("Input differs from the verified record-1426 paired E archive.")
    with np.load(source, allow_pickle=False) as data:
        ids, times = data["cell_ids"], data["timestamp_utc_ms"]
        actual, predicted, valid = data["actual_raw"], data["prediction_raw"], data["valid_mask"]
        np.testing.assert_array_equal(data["target_times"], np.arange(2893, 4320))
    np.testing.assert_array_equal(ids, [100 * r + c for r in range(40, 70) for c in range(40, 70)])
    np.testing.assert_array_equal(np.isfinite(predicted), valid)

    (destination / "series").mkdir()
    (destination / "grid").mkdir()
    write(destination / "time-axis.json", times.tolist(), compact=True)
    cells = []
    for index, cell_id in enumerate(ids.tolist()):
        y, p, use = actual[:, index], predicted[:, index], valid[:, index]
        positive = use & (y > 0)
        mae = float(np.mean(np.abs(p[use] - y[use])))
        mape_ratio = float(np.mean(np.abs(p[positive] - y[positive]) / y[positive]))
        cells.append(
            dict(
                id=cell_id,
                row=cell_id // 100,
                col=cell_id % 100,
                valid_count=int(use.sum()),
                mae=mae,
                mape_percent=100 * mape_ratio,
            )
        )
        write(
            destination / "series" / f"{cell_id}.json",
            dict(
                cell_id=cell_id,
                actual=json_values(y),
                predicted=json_values(p),
                valid=use.astype(np.uint8).tolist(),
            ),
            compact=True,
        )

    write(destination / "cells.json", cells, compact=True)
    # Canonical missing values give both JSON and binary layouts the same byte fingerprint.
    grid = np.stack([actual, predicted], axis=-1).astype("<f8", copy=False)
    grid[np.isnan(grid)] = np.nan
    for start in range(0, len(times), GRID_STEPS):
        (destination / "grid" / f"{start // GRID_STEPS}.bin").write_bytes(
            grid[start : start + GRID_STEPS].tobytes()
        )
    error = np.abs(predicted[valid] - actual[valid])
    positive = valid & (actual > 0)
    ratios = np.abs(predicted[positive] - actual[positive]) / actual[positive]
    metrics = dict(
        cell_count=len(cells),
        time_count=len(times),
        total_count=valid.size,
        valid_count=int(valid.sum()),
        excluded_count=int((~valid).sum()),
        missing_actual_count=int(np.isnan(actual).sum()),
        observed_only_count=int((~valid & np.isfinite(actual)).sum()),
        negative_prediction_count=int((predicted[valid] < 0).sum()),
        mape_target_count=int(positive.sum()),
        zero_target_count=int((valid & (actual == 0)).sum()),
        mape_cell_count=int(positive.any(axis=0).sum()),
        micro_mae=float(np.mean(error)),
        micro_mape_ratio=float(np.mean(ratios)),
        macro_mae=math.fsum(c["mae"] for c in cells) / len(cells),
        macro_mape_percent=math.fsum(c["mape_percent"] for c in cells) / len(cells),
    )
    metrics["micro_mape_percent"] = 100 * metrics["micro_mape_ratio"]
    metrics["macro_mape_ratio"] = metrics["macro_mape_percent"] / 100
    write(destination / "metrics.json", metrics)
    manifest = dict(
        schema_version="2.0",
        run_id="gecos-r30-1426",
        record=1426,
        model_id="gecos-rctl-tabicl-hybrid",
        model_name="GECOS–TabICLv2 hybrid",
        protocol_id="Milan-900-10min-v1.2",
        unit="Internet activity",
        timezone="Europe/Rome",
        split="evaluation",
        independent_test=False,
        horizon_minutes=10,
        context_steps=8,
        evaluation_target_indices=[2893, 4320],
        validation_target_indices=[2888, 4320],
        time_axis_path="time-axis.json",
        cells_path="cells.json",
        metrics_path="metrics.json",
        series_template="series/{cell_id}.json",
        grid_template="grid/{block}.bin",
        grid_block_steps=GRID_STEPS,
        grid_encoding="float64-le/time,cell,actual-predicted",
        grid_scale_min=float(np.nanmin(grid)),
        grid_scale_max=float(np.nanmax(grid)),
        grid_error_abs_max=float(np.max(error)),
        grid_activity_p95=float(np.nanpercentile(grid, 95)),
        grid_error_abs_p95=float(np.percentile(error, 95)),
        paired_source_sha256=SOURCE_SHA256,
        original_prediction_sha256=ARCHIVE_SHA256,
        grid_values_sha256=hashlib.sha256(grid.tobytes()).hexdigest(),
        source=dict(
            owner="Telecom Italia",
            title="Telecommunications - SMS, Call, Internet - MI",
            url="https://doi.org/10.7910/DVN/EGZHFV",
            credit="from BigDataChallenge contest",
            credit_url="https://theodi.fbk.eu/openbigdata/",
            license="ODbL 1.0",
            license_url="https://opendatacommons.org/licenses/odbl/1-0/",
        ),
    )
    write(destination / "manifest.json", manifest)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Verified final_forecast_and_actuals_E.npz")
    parser.add_argument("--output", type=Path, default=ROOT / "web/data/research/gecos-r30-1426")
    args = parser.parse_args()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=args.output.parent) as temporary:
        staged = Path(temporary)
        build(args.source, staged)
        validate_research(staged / "manifest.json", ROOT / "schemas")
        args.output.mkdir(exist_ok=True)
        for file in sorted(staged.rglob("*"), key=lambda p: p.name == "manifest.json"):
            dest = args.output / file.relative_to(staged)
            if file.is_file():
                dest.parent.mkdir(parents=True, exist_ok=True)
                file.replace(dest)
    print(f"Verified and exported record 1426 to {args.output}")


if __name__ == "__main__":
    main()
