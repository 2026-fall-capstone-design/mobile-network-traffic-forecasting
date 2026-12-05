"""Verify the public Milan evaluation without access to private inputs or NumPy."""

import hashlib
import math
import sys
from array import array
from datetime import UTC, datetime
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker

from traffic_forecasting.export import read_json
from traffic_forecasting.export.validation import safe_file

# Fingerprint of the verified E archive's paired raw arrays: time x cell x
# (actual, predicted), IEEE little-endian float64, all missing values canonical NaN.
E_GRID_SHA256 = "80529785b74f31cac96b0605b5870f0e4e701a4d2408de5f5571e2a806083517"
OFFICIAL = {
    "micro_mape_percent": 8.949733141241657,
    "micro_mae": 27.801441868606332,
    "macro_mape_percent": 8.953954240948041,
    "macro_mae": 27.79582147991725,
}
BASELINE_GRID_SHA256 = "428b6d506ad1f98b7c7b2d3aa51af71a646bb9837adbcf3444d6830adeefeaee"
BASELINE_SOURCE_SHA256 = "b102291698f307fc87a34d06e34af06c69ab48ff9ae20f1ac34805b1d37b32b5"
SEED_RESULTS = {
    53: (11.703856795257167, 29.775144373861107),
    54: (10.958370094509055, 29.66148070043699),
    55: (10.501030318850908, 29.74527092731052),
}
PAPER_TABLE_IV = {
    "url": "https://eprints.gla.ac.uk/362429/1/362429.pdf#page=11",
    "mape_percent": 10.0,
    "mae": 29.85,
}
GAP = float("nan")


def verify(condition, message):
    if not condition:
        raise ValueError(message)


def same_number(stored, expected, name):
    verify(
        type(stored) in (int, float)
        and math.isfinite(stored)
        and math.isclose(stored, expected, rel_tol=0, abs_tol=1e-12),
        f"{name} differs from the public predictions: expected {expected}, got {stored}.",
    )


def validate_schema(value, schemas, name):
    schema = read_json(schemas / f"{name}.schema.json")
    Draft202012Validator(schema, format_checker=FormatChecker()).validate(value)


def validate_catalog(directory: Path, schemas: Path):
    catalog = read_json(safe_file(directory, "catalog.json"))
    validate_schema(catalog, schemas, "catalog")
    ids = [run["id"] for run in catalog["runs"]]
    verify(
        len(set(ids)) == len(ids) and catalog["default_run"] in ids,
        "Catalog run IDs must be unique and include the default.",
    )
    for run in catalog["runs"]:
        path = safe_file(directory, run["path"])
        if run["kind"] == "research":
            verify(read_json(path)["run_id"] == run["id"], "Research catalog ID mismatch.")
            comparison = run.get("comparison_path")
            extra = [safe_file(directory, p) for p in run.get("additional_comparison_paths", [])]
            verify(not extra or comparison, "Additional comparisons require the baseline.")
            model_ids = [read_json(p)["model_id"] for p in extra]
            verify(
                model_ids in ([], ["standalone-tabiclv2-ensemble"]),
                "Unexpected additional models.",
            )
            validate_research(
                path, schemas, safe_file(directory, comparison) if comparison else None, extra
            )
        else:
            verify(
                "comparison_path" not in run and "additional_comparison_paths" not in run,
                "Only research runs support paired comparisons.",
            )
            # The regular demo validator independently checks this manifest and its contents.
            verify(path == directory / "manifest.json", "Unexpected demo manifest.")
            verify(
                run["id"] in {entry["id"] for entry in read_json(path)["runs"]},
                "Unknown demo catalog ID.",
            )


def cell_column(column, steps):
    verify(isinstance(column, list) and len(column) == steps, "Invalid series length.")
    verify(
        all(x is None or (type(x) in (int, float) and math.isfinite(x)) for x in column),
        "Expected finite values or null.",
    )
    return array("d", (GAP if x is None else x for x in column))


def measure_cell(record, payload, steps):
    """Cross-check masks and metrics; retain the paired columns for binary grid comparison."""
    verify(record["id"] == payload["cell_id"], "Series cell ID mismatch.")
    actual = cell_column(payload["actual"], steps)
    predicted = cell_column(payload["predicted"], steps)
    valid = payload["valid"]
    verify(
        len(valid) == steps and all(type(v) is int and v in (0, 1) for v in valid),
        "Invalid valid_q8 mask.",
    )
    scores = score_cell(record, actual, predicted, valid)
    return actual, predicted, scores


def score_cell(record, actual, predicted, valid):
    errors = []
    ratios = []
    for y, p, include in zip(actual, predicted, valid, strict=True):
        verify(
            (math.isnan(y) or y >= 0) and bool(include) == math.isfinite(p),
            "Forecast presence or activity differs from the mask.",
        )
        if include:
            verify(math.isfinite(y), "Valid target must be observed.")
            error = abs(p - y)
            errors.append(error)
            if y > 0:
                ratios.append(error / y)
    verify(len(errors) == record["valid_count"] and ratios, "Invalid cell sample count.")
    ae, ape = math.fsum(errors), math.fsum(ratios)
    same_number(record["mae"], ae / len(errors), "Cell MAE")
    same_number(record["mape_percent"], 100 * ape / len(ratios), "Cell MAPE")
    return ae, ape, len(errors), len(ratios)


def validate_research(
    path: Path, schemas: Path, comparison_path: Path | None = None, additional_paths=()
):
    manifest = read_json(path)
    validate_schema(manifest, schemas, "research-manifest")
    root = path.parent
    times = read_json(safe_file(root, manifest["time_axis_path"]))
    start = int(datetime(2013, 11, 21, 1, 10, tzinfo=UTC).timestamp() * 1000)
    verify(times == list(range(start, start + 1427 * 600000, 600000)), "Unexpected E time axis.")
    cells = read_json(safe_file(root, manifest["cells_path"]))
    verify(
        [cell["id"] for cell in cells]
        == [100 * r + c for r in range(40, 70) for c in range(40, 70)],
        "Unexpected cell ID order.",
    )
    steps, size = len(times), len(cells)
    pairs = array("d", [GAP]) * (steps * size * 2)
    totals = []
    missing_actual = negative = 0
    for index, cell in enumerate(cells):
        value = cell["id"]
        verify((cell["row"], cell["col"]) == divmod(value, 100), "Grid coordinates mismatch.")
        relative = manifest["series_template"].format(cell_id=value)
        series = read_json(safe_file(root, relative))
        actual, predicted, scores = measure_cell(cell, series, steps)
        totals.append(scores)
        missing_actual += sum(map(math.isnan, actual))
        negative += sum(x < 0 for x in predicted)
        pairs[2 * index :: 2 * size] = actual
        pairs[2 * index + 1 :: 2 * size] = predicted
    if sys.byteorder != "little":
        pairs.byteswap()
    expected = memoryview(pairs).cast("B")
    verify(
        hashlib.sha256(expected).hexdigest() == manifest["grid_values_sha256"],
        "Public series differ from the manifest fingerprint.",
    )
    is_record_1426 = manifest["run_id"] == "gecos-r30-1426"
    if is_record_1426:
        verify(
            manifest["record"] == 1426 and manifest["grid_values_sha256"] == E_GRID_SHA256,
            "Public series differ from the verified record-1426 E arrays.",
        )
    block_steps = manifest["grid_block_steps"]
    for start in range(0, steps, block_steps):
        relative = manifest["grid_template"].format(block=start // block_steps)
        binary = safe_file(root, relative).read_bytes()
        row_bytes = 2 * size * 8
        verify(
            binary == expected[start * row_bytes : min(start + block_steps, steps) * row_bytes],
            f"{relative} differs from cell series.",
        )

    metrics = read_json(safe_file(root, manifest["metrics_path"]))
    ae, ape, n, eligible = zip(*totals, strict=True)
    count, positive = sum(n), sum(eligible)
    counts = dict(
        cell_count=size,
        time_count=steps,
        total_count=size * steps,
        valid_count=count,
        excluded_count=size * steps - count,
        missing_actual_count=missing_actual,
        observed_only_count=size * steps - count - missing_actual,
        mape_target_count=positive,
        zero_target_count=count - positive,
        negative_prediction_count=negative,
        mape_cell_count=sum(v > 0 for v in eligible),
    )
    for name, number in counts.items():
        verify(metrics[name] == number, f"Incorrect research count: {name}.")
    values = dict(
        micro_mae=math.fsum(ae) / count,
        micro_mape_percent=100 * math.fsum(ape) / positive,
        macro_mae=math.fsum(cell["mae"] for cell in cells) / size,
        macro_mape_percent=math.fsum(cell["mape_percent"] for cell in cells) / size,
    )
    for name, number in values.items():
        same_number(metrics[name], number, name)
        if is_record_1426:
            same_number(metrics[name], OFFICIAL[name], name)
    for level in ("micro", "macro"):
        same_number(metrics[f"{level}_mape_ratio"], metrics[f"{level}_mape_percent"] / 100, level)

    if comparison_path or additional_paths:
        if sys.byteorder != "little":
            pairs.byteswap()
        if comparison_path:
            validate_baseline(comparison_path, manifest, cells, pairs, steps)
        for extra in additional_paths:
            validate_baseline(extra, manifest, cells, pairs, steps, standalone=True)


def validate_baseline(path, manifest, cells, pairs, steps, *, standalone=False):
    """Recompute a comparison forecast against the shared observations and mask."""
    model = read_json(path)
    verify(model["run_id"] == manifest["run_id"], "Wrong comparison run.")
    if standalone:
        verify(model["model_id"] == "standalone-tabiclv2-ensemble", "Wrong standalone model.")
        verify("record" not in model and "paper" not in model, "Incorrect standalone provenance.")
        verify(
            model["config_id"] == "tabicl-cell-ctx2864+relnorm+time+act1+nbr1"
            and model["ensemble_method"] == "arithmetic_mean",
            "Unexpected standalone configuration.",
        )
        for digest in [model["source_sha256"], *(s["source_sha256"] for s in model["seeds"])]:
            verify(
                isinstance(digest, str)
                and len(digest) == 64
                and all(c in "0123456789abcdef" for c in digest),
                "Invalid standalone source fingerprint.",
            )
    else:
        verify(model["record"] == 1009, "Wrong baseline record.")
        verify(model["model_id"] == "gecos-rctl-baseline-ensemble", "Wrong baseline model.")
        verify(model["source_sha256"] == BASELINE_SOURCE_SHA256, "Unexpected source archive.")
        verify(model["paper"] == PAPER_TABLE_IV, "Unexpected published 900-cell reference.")
    verify(model["series_template"] == "series/{cell_id}.bin", "Unexpected baseline series path.")
    verify(model["grid_template"] == "grid/{block}.bin", "Unexpected baseline grid path.")
    baseline_cells = read_json(safe_file(path.parent, model["cells_path"]))
    verify([c["id"] for c in baseline_cells] == [c["id"] for c in cells], "Baseline cell order.")
    size = len(cells)
    grid = array("d", [GAP]) * (size * steps)
    totals = []
    for i, cell in enumerate(baseline_cells):
        raw = safe_file(
            path.parent, model["series_template"].format(cell_id=cell["id"])
        ).read_bytes()
        verify(len(raw) == steps * 8, "Incomplete baseline series.")
        predicted = array("d")
        predicted.frombytes(raw)
        if sys.byteorder != "little":
            predicted.byteswap()
        actual = pairs[2 * i :: 2 * size]
        valid = map(math.isfinite, pairs[2 * i + 1 :: 2 * size])
        totals.append(score_cell(cell, actual, predicted, valid))
        grid[i::size] = predicted
    if sys.byteorder != "little":
        grid.byteswap()
    data = memoryview(grid).cast("B")
    verify(
        hashlib.sha256(data).hexdigest() == model["grid_values_sha256"]
        and (standalone or model["grid_values_sha256"] == BASELINE_GRID_SHA256),
        "Comparison forecast fingerprint mismatch.",
    )
    stride = manifest["grid_block_steps"]
    for start in range(0, steps, stride):
        relative = model["grid_template"].format(block=start // stride)
        block = safe_file(path.parent, relative).read_bytes()
        verify(
            block == data[start * size * 8 : (start + stride) * size * 8], f"Mismatch: {relative}"
        )
    ae, ape, ns, positives = zip(*totals, strict=True)
    metrics = model["metrics"]
    verify(metrics["cell_count"] == size and metrics["valid_count"] == sum(ns), "Baseline counts.")
    expected = {
        "micro_mae": math.fsum(ae) / sum(ns),
        "micro_mape_percent": 100 * math.fsum(ape) / sum(positives),
        "macro_mae": math.fsum(c["mae"] for c in baseline_cells) / size,
        "macro_mape_percent": math.fsum(c["mape_percent"] for c in baseline_cells) / size,
    }
    for key, value in expected.items():
        same_number(metrics[key], value, key)
    seeds = model["seeds"]
    verify([s["seed"] for s in seeds] == list(SEED_RESULTS), "Expected seeds 53, 54 and 55.")
    for pos, metric in enumerate(("micro_mape_percent", "micro_mae")):
        for s in seeds:
            if standalone:
                verify(
                    type(s[metric]) in (int, float) and math.isfinite(s[metric]) and s[metric] >= 0,
                    "Invalid standalone seed metric.",
                )
            else:
                same_number(s[metric], SEED_RESULTS[s["seed"]][pos], f"Seed {s['seed']} {metric}")
        same_number(
            model["seed_mean"][metric], math.fsum(s[metric] for s in seeds) / len(seeds), metric
        )
