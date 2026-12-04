import math
import struct
from pathlib import Path

import pytest

from traffic_forecasting.export import read_json, write_json
from traffic_forecasting.export.research import measure_cell, validate_catalog

SCHEMAS = Path(__file__).resolve().parents[1] / "schemas"


def test_missing_window_preserves_target_and_signed_forecast():
    cell = {"id": 5340, "valid_count": 2, "mae": 0.75, "mape_percent": 150}
    series = {
        "cell_id": 5340,
        "actual": [1, None, 2.5, 0],
        "predicted": [-0.5, None, None, 0],
        "valid": [1, 0, 0, 1],
    }
    actual, predicted, (absolute, relative, included, positive) = measure_cell(cell, series, 4)
    assert actual[2] == 2.5 and math.isnan(predicted[2])
    assert math.isnan(actual[1]) and predicted[0] == -0.5
    assert (absolute, relative, included, positive) == (1.5, 1.5, 2, 1)


@pytest.mark.parametrize(
    ("actual", "prediction", "include"),
    [(2.5, 0, 0), (None, 1, 1), (1, None, 1), (2, float("inf"), 1)],
)
def test_research_rejects_invalid_or_fabricated_predictions(actual, prediction, include):
    record = {"id": 5340, "valid_count": 1, "mae": 1, "mape_percent": 100}
    series = {"cell_id": 5340, "actual": [actual], "predicted": [prediction], "valid": [include]}
    with pytest.raises(ValueError):
        measure_cell(record, series, 1)


def test_catalog_rejects_duplicate_runs(tmp_path):
    run = {"id": "test", "name": "Example", "kind": "research", "path": "manifest.json"}
    write_json(
        tmp_path / "catalog.json",
        {"schema_version": "2.0", "default_run": "test", "runs": [run, run]},
    )
    with pytest.raises(ValueError, match="unique"):
        validate_catalog(tmp_path, SCHEMAS)


def test_published_reference_points_and_run_catalog():
    directory = SCHEMAS.parent / "web/data"
    catalog = read_json(directory / "catalog.json")
    assert catalog["default_run"] == "gecos-r30-1426"
    runs = {row["id"]: row for row in catalog["runs"]}
    assert runs["synthetic-demo-v1"]["kind"] == "demo"
    root = (directory / runs["gecos-r30-1426"]["path"]).parent
    times = read_json(root / "time-axis.json")
    reference = read_json(root / "series/5341.json")
    index = times.index(1385632200000)  # 2013-11-28 09:50 UTC
    assert reference["actual"][index] == 10.728587732610103
    assert reference["predicted"][index] == 23.61036893886675
    comparison = directory / runs[catalog["default_run"]]["comparison_path"]
    baseline = read_json(comparison)
    prediction = (comparison.parent / "series/5341.bin").read_bytes()
    assert struct.unpack_from("<d", prediction, index * 8)[0] == 24.506834323533838
    assert baseline["seed_mean"]["micro_mape_percent"] == pytest.approx(11.054419069539044)
    assert baseline["metrics"]["micro_mape_percent"] == pytest.approx(11.019582257050924)
    assert baseline["paper"]["mape_percent"] == 10.0
