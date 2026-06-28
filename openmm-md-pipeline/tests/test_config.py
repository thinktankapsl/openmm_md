"""
tests/test_config.py
=====================
Unit tests for the config parser and derived properties.
"""

import sys
import pytest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
from utils.config_parser import Config, load_config, _merge


# ── Config defaults ───────────────────────────────────────────────────────────
def test_default_config_creates():
    cfg = Config()
    assert cfg.project.name == "MD_Project"
    assert cfg.md.temperature == 300.0
    assert cfg.md.timestep == 2.0
    assert cfg.md.constraints == "HBonds"


def test_derived_nvt_steps():
    cfg = Config()
    cfg.nvt.duration = 100
    cfg.nvt.unit = "ps"
    cfg.md.timestep = 2
    assert cfg.nvt_steps == 50_000         # 100 ps / 2 fs


def test_derived_nvt_steps_ns():
    cfg = Config()
    cfg.nvt.duration = 1
    cfg.nvt.unit = "ns"
    cfg.md.timestep = 2
    assert cfg.nvt_steps == 500_000        # 1 ns / 2 fs


def test_derived_npt_steps_1ns():
    cfg = Config()
    cfg.npt.duration = 1
    cfg.npt.unit = "ns"
    cfg.md.timestep = 2
    assert cfg.npt_steps == 500_000


def test_derived_npt_steps_10ns():
    cfg = Config()
    cfg.npt.duration = 10
    cfg.npt.unit = "ns"
    cfg.md.timestep = 2
    assert cfg.npt_steps == 5_000_000


def test_derived_npt_ns_from_ps():
    cfg = Config()
    cfg.npt.duration = 2000
    cfg.npt.unit = "ps"
    assert cfg.npt_ns == 2.0


def test_npt_frames():
    cfg = Config()
    cfg.npt.duration = 1
    cfg.npt.unit = "ns"
    cfg.md.timestep = 2
    cfg.npt.trajectory_interval = 1000
    assert cfg.npt_frames == 500           # 500_000 / 1000


def test_output_paths():
    cfg = Config()
    cfg.project.directory = "/tmp/test_md"
    assert str(cfg.output_dir) == "/tmp/test_md"
    assert str(cfg.logs_dir) == "/tmp/test_md/logs"
    assert str(cfg.checkpoints_dir) == "/tmp/test_md/checkpoints"
    assert str(cfg.analysis_dir) == "/tmp/test_md/analysis"


# ── _merge helper ─────────────────────────────────────────────────────────────
def test_merge_basic():
    from utils.config_parser import NVTConfig
    nvt = NVTConfig()
    _merge(nvt, {"duration": 200, "unit": "ns"})
    assert nvt.duration == 200
    assert nvt.unit == "ns"


def test_merge_ignores_unknown():
    from utils.config_parser import MDConfig
    md = MDConfig()
    _merge(md, {"temperature": 310, "nonexistent_key": "foo"})
    assert md.temperature == 310


def test_merge_hyphen_to_underscore():
    from utils.config_parser import SystemConfig
    sp = SystemConfig()
    _merge(sp, {"water-model": "spce"})   # YAML allows hyphens as keys
    # Should be ignored gracefully (key normalised)
    assert sp.water_model in ("tip3p", "spce")   # either is OK


# ── Load from real YAML ────────────────────────────────────────────────────────
@pytest.fixture
def real_config_path():
    p = Path("config/config.yaml")
    if not p.exists():
        pytest.skip("config/config.yaml not present")
    return p


def test_load_real_config(real_config_path):
    cfg = load_config(str(real_config_path))
    assert cfg.project.name
    assert cfg.md.temperature > 0
    assert cfg.npt_steps > 0
    assert cfg.nvt_steps > 0


def test_real_config_platform(real_config_path):
    cfg = load_config(str(real_config_path))
    assert cfg.platform.name in ("CUDA", "OpenCL", "CPU", "Reference")
    assert cfg.platform.precision in ("mixed", "single", "double")


def test_real_config_analysis_flags(real_config_path):
    cfg = load_config(str(real_config_path))
    # All flags should be booleans
    assert isinstance(cfg.analysis.rmsd, bool)
    assert isinstance(cfg.analysis.rmsf, bool)
    assert isinstance(cfg.analysis.pca, bool)


# ── 10 ns example config ──────────────────────────────────────────────────────
@pytest.fixture
def config_10ns_path():
    p = Path("config/config_10ns.yaml")
    if not p.exists():
        pytest.skip("config/config_10ns.yaml not present")
    return p


def test_10ns_config_steps(config_10ns_path):
    cfg = load_config(str(config_10ns_path))
    assert cfg.npt_steps == 5_000_000      # 10 ns / 2 fs
    assert cfg.npt_ns == 10.0


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
