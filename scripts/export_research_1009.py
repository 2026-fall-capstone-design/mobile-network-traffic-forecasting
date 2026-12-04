"""Publish the record-1009 GECOS ensemble against the existing Milan evaluation."""

import argparse
import hashlib
import math
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from export_research_1426 import write

from traffic_forecasting.export import read_json
from traffic_forecasting.export.research import (
    BASELINE_GRID_SHA256,
    BASELINE_SOURCE_SHA256,
    E_GRID_SHA256,
    PAPER_TABLE_IV,
    validate_research,
)

ROOT = Path(__file__).resolve().parents[1]
ANALYSIS_SHA256 = "180bcafe762e53391cb8a7ebb7d4c3ff949c596c180051b0d5ea04c12c2c4f29"


def checked(path, digest):
    with path.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != digest:
            raise ValueError(f"Unexpected source fingerprint for {path.name}")
    return path


def scores(actual, prediction, valid):
    error = np.abs(prediction[valid] - actual[valid])
    positive = valid & (actual > 0)
    pct = np.mean(np.abs(prediction[positive] - actual[positive]) / actual[positive]) * 100
    return {"micro_mape_percent": float(pct), "micro_mae": float(np.mean(error))}


def build(snapshot, run, out):
    audit = read_json(checked(snapshot / "057_analysis.json", ANALYSIS_SHA256))
    manifest = read_json(run / "manifest.json")
    cells = read_json(run / manifest["cells_path"])
    ids = [c["id"] for c in cells]
    times = read_json(run / manifest["time_axis_path"])
    target_indices = np.arange(*manifest["evaluation_target_indices"])
    stride = manifest["grid_block_steps"]
    blocks = [
        run / manifest["grid_template"].format(block=i // stride)
        for i in range(0, len(times), stride)
    ]
    paired = b"".join(p.read_bytes() for p in blocks)
    if hashlib.sha256(paired).hexdigest() != E_GRID_SHA256:
        raise ValueError("Milan public grid differs from the verified record-1426 source.")
    grid = np.frombuffer(paired, dtype="<f8").reshape(len(times), len(ids), 2)
    actual, hybrid = grid[:, :, 0], grid[:, :, 1]
    valid = np.isfinite(hybrid)
    seeds, forecasts = [], []
    for name, record in zip(
        ("370_final_53.npz", "372_final_54.npz", "374_final_55.npz"), audit["scores"], strict=True
    ):
        with np.load(
            checked(snapshot / name, record["prediction"]["sha256"]), allow_pickle=False
        ) as source:
            np.testing.assert_array_equal(source["cell_ids"], ids)
            np.testing.assert_array_equal(source["target_times"], target_indices)
            np.testing.assert_array_equal(source["timestamp_utc_ms"], times)
            np.testing.assert_array_equal(source["valid_mask"], valid)
            values = source["prediction_raw"]
            np.testing.assert_array_equal(np.isfinite(values), valid)
            measured = scores(actual, values, valid)
            audited = record["audit_float64"]
            np.testing.assert_allclose(
                [measured["micro_mape_percent"], measured["micro_mae"]],
                [audited["micro_MAPE_percent"], audited["micro_MAE"]],
                rtol=0,
                atol=1e-12,
            )
            seeds.append({"seed": int(record["id"]), **measured})
            forecasts.append(values)
    with np.load(
        checked(snapshot / "376_fixed_three_seed_mean_prediction.npz", BASELINE_SOURCE_SHA256),
        allow_pickle=False,
    ) as source:
        np.testing.assert_array_equal(source["cell_ids"], ids)
        np.testing.assert_array_equal(source["target_times"], target_indices)
        np.testing.assert_array_equal(source["valid_mask"], valid)
        prediction = np.where(valid, source["prediction_raw"], np.nan).astype("<f8")
    np.testing.assert_allclose(prediction, np.mean(forecasts, axis=0), rtol=1e-13, atol=1e-13)
    digest = hashlib.sha256(prediction.tobytes()).hexdigest()
    if digest != BASELINE_GRID_SHA256:
        raise ValueError("Export differs from the verified ensemble predictions.")

    (out / "series").mkdir()
    (out / "grid").mkdir()
    cell_metrics = []
    for i, cell_id in enumerate(ids):
        col = prediction[:, i]
        (out / "series" / f"{cell_id}.bin").write_bytes(col.tobytes())
        score = scores(actual[:, i], col, valid[:, i])
        cell_metrics.append(
            {
                "id": cell_id,
                "valid_count": int(valid[:, i].sum()),
                "mae": score["micro_mae"],
                "mape_percent": score["micro_mape_percent"],
            }
        )
    for start in range(0, len(times), stride):
        (out / "grid" / f"{start // stride}.bin").write_bytes(
            prediction[start : start + stride].tobytes()
        )

    metrics = {
        "cell_count": len(ids),
        "valid_count": int(valid.sum()),
        **scores(actual, prediction, valid),
        "macro_mae": math.fsum(c["mae"] for c in cell_metrics) / len(ids),
        "macro_mape_percent": math.fsum(c["mape_percent"] for c in cell_metrics) / len(ids),
    }
    seed_mean = {
        k: math.fsum(s[k] for s in seeds) / len(seeds) for k in ("micro_mae", "micro_mape_percent")
    }
    model = {
        "run_id": manifest["run_id"],
        "record": 1009,
        "model_id": "gecos-rctl-baseline-ensemble",
        "model_name": "GECOS baseline · 3-seed ensemble",
        "source_sha256": BASELINE_SOURCE_SHA256,
        "grid_values_sha256": digest,
        "series_template": "series/{cell_id}.bin",
        "grid_template": "grid/{block}.bin",
        "metrics": metrics,
        "seed_mean": seed_mean,
        "seeds": seeds,
        "paper": PAPER_TABLE_IV,
        "cells_path": "cells.json",
    }
    write(out / "cells.json", cell_metrics, compact=True)
    write(out / "comparison.json", model)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("snapshot", type=Path, help="Record 1009 source_snapshot directory")
    parser.add_argument("--run-root", type=Path, default=ROOT / "web/data/research/gecos-r30-1426")
    args = parser.parse_args()
    with TemporaryDirectory(dir=args.run_root) as tmp:
        stage = Path(tmp)
        build(args.snapshot, args.run_root, stage)
        validate_research(
            args.run_root / "manifest.json", ROOT / "schemas", stage / "comparison.json"
        )
        destination = args.run_root / "baseline"
        for src in sorted(stage.rglob("*"), key=lambda p: p.name == "comparison.json"):
            if src.is_file():
                target = destination / src.relative_to(stage)
                target.parent.mkdir(parents=True, exist_ok=True)
                src.replace(target)
    print(f"Verified and published baseline files in {destination}")


if __name__ == "__main__":
    main()
