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
            validate_research(path, schemas)
        else:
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
    return actual, predicted, (ae, ape, len(errors), len(ratios))


def validate_research(path: Path, schemas: Path):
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
