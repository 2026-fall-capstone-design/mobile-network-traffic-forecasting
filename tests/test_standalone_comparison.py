"""The standalone binary comparison must agree with the shared observations and mask."""

import hashlib
import struct
from array import array

import pytest

from traffic_forecasting.export import write_json
from traffic_forecasting.export.research import validate_baseline


def test_standalone_comparison_validates_and_rejects_corrupted_grid(tmp_path):
    # Two steps, one cell; the second target is observed but not eligible.
    pairs = array("d", [10.0, 9.0, 20.0, float("nan")])
    raw = struct.pack("<dd", 8.0, float("nan"))
    (tmp_path / "series").mkdir()
    (tmp_path / "grid").mkdir()
    (tmp_path / "series/4040.bin").write_bytes(raw)
    (tmp_path / "grid/0.bin").write_bytes(raw)
    write_json(
        tmp_path / "cells.json", [{"id": 4040, "valid_count": 1, "mae": 2.0, "mape_percent": 20.0}]
    )
    model = {
        "run_id": "gecos-r30-1426",
        "model_id": "standalone-tabiclv2-ensemble",
        "config_id": "tabicl-cell-ctx2864+relnorm+time+act1+nbr1",
        "ensemble_method": "arithmetic_mean",
        "source_sha256": "a" * 64,
        "grid_values_sha256": hashlib.sha256(raw).hexdigest(),
        "series_template": "series/{cell_id}.bin",
        "grid_template": "grid/{block}.bin",
        "cells_path": "cells.json",
        "metrics": {
            "cell_count": 1,
            "valid_count": 1,
            "micro_mae": 2.0,
            "micro_mape_percent": 20.0,
            "macro_mae": 2.0,
            "macro_mape_percent": 20.0,
        },
        "seeds": [
            {"seed": s, "source_sha256": "b" * 64, "micro_mae": 2.0, "micro_mape_percent": 20.0}
            for s in (53, 54, 55)
        ],
        "seed_mean": {"micro_mae": 2.0, "micro_mape_percent": 20.0},
    }
    path = tmp_path / "comparison.json"
    write_json(path, model)
    manifest = {"run_id": "gecos-r30-1426", "grid_block_steps": 6}
    cells = [{"id": 4040}]
    validate_baseline(path, manifest, cells, pairs, 2, standalone=True)
    (tmp_path / "grid/0.bin").write_bytes(struct.pack("<dd", 7.0, float("nan")))
    with pytest.raises(ValueError, match="Mismatch"):
        validate_baseline(path, manifest, cells, pairs, 2, standalone=True)
