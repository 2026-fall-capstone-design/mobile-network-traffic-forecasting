"""Publish the three-seed direct TabICLv2 ensemble as a shared Milan comparison."""

import argparse
import csv
import gzip
import hashlib
import math
from itertools import zip_longest
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
from export_research_1009 import scores
from export_research_1426 import write

from traffic_forecasting.export import read_json
from traffic_forecasting.export.research import E_GRID_SHA256, validate_research

ROOT = Path(__file__).resolve().parents[1]
CONFIG = "tabicl-cell-ctx2864+relnorm+time+act1+nbr1"
SEEDS = (53, 54, 55)


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def verify_seed_sources(seed_dir, ids, times, actual, valid, prediction):
    """Check every original CSV row, and independently reproduce the ensemble and seed scores."""
    paths = [seed_dir / f"test_seed{s}.csv.gz" for s in SEEDS]
    cols = [
        "protocol_id",
        "model_id",
        "config_id",
        "split",
        "cell_id",
        "timestamp_utc_ms",
        "y_true_raw",
        "valid_q8",
        "mape_eligible",
    ]
    cell_index = {int(cid): j for j, cid in enumerate(ids)}
    time_index = {int(t): i for i, t in enumerate(times)}
    forecasts = np.full((len(SEEDS), *valid.shape), np.nan)
    seen = np.zeros(valid.shape, dtype=bool)
    files = [gzip.open(p, "rt", newline="") for p in paths]
    try:
        for rows in zip_longest(*(csv.DictReader(f) for f in files)):
            if any(row is None for row in rows):
                raise ValueError("Seed row count mismatch.")
            a = rows[0]
            if any(any(row[k] != a[k] for k in cols) for row in rows[1:]):
                raise ValueError("Seed sample mismatch.")
            if (a["protocol_id"], a["config_id"], a["split"], a["model_id"]) != (
                "Milan-900-10min-v1.2",
                CONFIG,
                "evaluation",
                "tabiclv2-regressor-20260212",
            ) or tuple(int(row["seed"]) for row in rows) != SEEDS:
                raise ValueError("Unexpected seed experiment identity.")
            i, j = time_index[int(a["timestamp_utc_ms"])], cell_index[int(a["cell_id"])]
            if seen[i, j] or (a["valid_q8"] == "True") != valid[i, j]:
                raise ValueError("Duplicate sample or invalid mask.")
            seen[i, j] = True
            if valid[i, j]:
                if not math.isclose(
                    float(a["y_true_raw"]), actual[i, j], rel_tol=1e-12, abs_tol=1e-10
                ):
                    raise ValueError("Actual value mismatch.")
                if a["mape_eligible"] != str(actual[i, j] > 0):
                    raise ValueError("MAPE eligibility mismatch.")
                forecasts[:, i, j] = [float(row["y_pred_raw"]) for row in rows]
    finally:
        for f in files:
            f.close()
    np.testing.assert_array_equal(seen, np.ones_like(seen))
    for values in forecasts:
        np.testing.assert_array_equal(np.isfinite(values), valid)
    np.testing.assert_allclose(prediction, forecasts.mean(axis=0), rtol=1e-13, atol=1e-13)
    seeds = []
    for seed, path, values in zip(SEEDS, paths, forecasts, strict=True):
        measured = scores(actual, values, valid)
        metadata = read_json(seed_dir / f"test_seed{seed}.json")
        if (metadata["seed"], metadata["config_id"], metadata["target_t_range"]) != (
            seed,
            CONFIG,
            [2893, 4320],
        ):
            raise ValueError("Unexpected seed metadata.")
        for key, logkey in (("micro_mape_percent", "micro_mape_pct"), ("micro_mae", "micro_mae")):
            if not math.isclose(measured[key], metadata["tabicl"][logkey], rel_tol=0, abs_tol=1e-9):
                raise ValueError(f"Seed {seed} {key} differs from its experiment log.")
        seeds.append({"seed": seed, "source_sha256": digest(path), **measured})
    return seeds


def build(source, seed_dir, run, out):
    manifest = read_json(run / "manifest.json")
    ids = [c["id"] for c in read_json(run / manifest["cells_path"])]
    times = read_json(run / manifest["time_axis_path"])
    stride = manifest["grid_block_steps"]
    paired = b"".join(
        (run / manifest["grid_template"].format(block=i // stride)).read_bytes()
        for i in range(0, len(times), stride)
    )
    if hashlib.sha256(paired).hexdigest() != E_GRID_SHA256:
        raise ValueError("Milan reference grid fingerprint mismatch.")
    grid = np.frombuffer(paired, dtype="<f8").reshape(len(times), len(ids), 2)
    actual, hybrid = grid[:, :, 0], grid[:, :, 1]
    valid = np.isfinite(hybrid)
    with np.load(source, allow_pickle=False) as data:
        np.testing.assert_array_equal(data["cell_ids"], ids)
        np.testing.assert_array_equal(data["timestamp_utc_ms"], times)
        np.testing.assert_array_equal(
            data["target_times"], np.arange(*manifest["evaluation_target_indices"])
        )
        np.testing.assert_array_equal(data["valid_mask"], valid)
        np.testing.assert_array_equal(data["actual_raw"], actual)
        prediction = np.where(valid, data["prediction_raw"], np.nan).astype("<f8")
        np.testing.assert_array_equal(np.isfinite(data["prediction_raw"]), valid)
    seeds = verify_seed_sources(seed_dir, ids, times, actual, valid, prediction)
    (out / "series").mkdir()
    (out / "grid").mkdir()
    cells = []
    for j, cid in enumerate(ids):
        col = prediction[:, j]
        (out / "series" / f"{cid}.bin").write_bytes(col.tobytes())
        score = scores(actual[:, j], col, valid[:, j])
        cells.append(
            {
                "id": cid,
                "valid_count": int(valid[:, j].sum()),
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
        "macro_mae": math.fsum(c["mae"] for c in cells) / len(ids),
        "macro_mape_percent": math.fsum(c["mape_percent"] for c in cells) / len(ids),
    }
    seed_mean = {
        k: math.fsum(s[k] for s in seeds) / len(seeds) for k in ("micro_mae", "micro_mape_percent")
    }
    model = {
        "run_id": manifest["run_id"],
        "model_id": "standalone-tabiclv2-ensemble",
        "model_name": "Standalone TabICLv2 · 3-seed ensemble",
        "config_id": CONFIG,
        "ensemble_method": "arithmetic_mean",
        "source_sha256": digest(source),
        "grid_values_sha256": hashlib.sha256(prediction.tobytes()).hexdigest(),
        "series_template": "series/{cell_id}.bin",
        "grid_template": "grid/{block}.bin",
        "metrics": metrics,
        "seed_mean": seed_mean,
        "seeds": seeds,
        "cells_path": "cells.json",
    }
    write(out / "cells.json", cells, compact=True)
    write(out / "comparison.json", model)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("--seed-dir", type=Path, required=True)
    parser.add_argument("--run-root", type=Path, default=ROOT / "web/data/research/gecos-r30-1426")
    args = parser.parse_args()
    dest = args.run_root / "standalone"
    if dest.exists():
        raise FileExistsError(dest)
    with TemporaryDirectory(dir=args.run_root) as tmp:
        stage = Path(tmp) / "standalone"
        stage.mkdir()
        build(args.source, args.seed_dir, args.run_root, stage)
        validate_research(
            args.run_root / "manifest.json",
            ROOT / "schemas",
            args.run_root / "baseline/comparison.json",
            [stage / "comparison.json"],
        )
        stage.rename(dest)
    print(f"Verified and published Standalone TabICLv2 in {dest}")


if __name__ == "__main__":
    main()
