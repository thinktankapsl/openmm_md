#!/usr/bin/env python3
"""
tests/test_setup.py
====================
Verifies all required dependencies are correctly installed.
Run this before starting a simulation.

Usage:
    python tests/test_setup.py
    python -m pytest tests/test_setup.py -v
"""

import sys
import subprocess
import importlib
from pathlib import Path

RESET = "\033[0m"; GREEN = "\033[32m"; RED = "\033[31m"; YELLOW = "\033[33m"; BOLD = "\033[1m"
OK  = f"{GREEN}  ✓{RESET}"
ERR = f"{RED}  ✗{RESET}"
WRN = f"{YELLOW}  ⚠{RESET}"


class SetupChecker:
    def __init__(self):
        self.failures = []
        self.warnings = []

    def check_python_pkg(self, import_name: str, display: str, min_ver: str = None, required: bool = True):
        try:
            mod = importlib.import_module(import_name)
            ver = getattr(mod, "__version__", "?")
            if min_ver:
                from packaging.version import Version
                try:
                    if Version(ver) < Version(min_ver):
                        print(f"{WRN}  {display:<20} {ver}  (need ≥ {min_ver})")
                        self.warnings.append(display)
                        return
                except Exception:
                    pass
            print(f"{OK}  {display:<20} {ver}")
        except ImportError:
            if required:
                print(f"{ERR}  {display:<20} NOT FOUND  ← required")
                self.failures.append(display)
            else:
                print(f"{WRN}  {display:<20} NOT FOUND  (optional)")
                self.warnings.append(display)

    def check_cli(self, cmd: str, display: str, required: bool = True):
        try:
            result = subprocess.run(
                [cmd, "--version"], capture_output=True, text=True, timeout=10
            )
            ver = (result.stdout or result.stderr).strip().split("\n")[0]
            print(f"{OK}  {display:<20} {ver[:50]}")
        except (FileNotFoundError, subprocess.TimeoutExpired):
            if required:
                print(f"{ERR}  {display:<20} NOT FOUND  ← required")
                self.failures.append(display)
            else:
                print(f"{WRN}  {display:<20} NOT FOUND  (optional)")
                self.warnings.append(display)

    def check_openmm_platform(self, name: str):
        try:
            from openmm import Platform
            p = Platform.getPlatformByName(name)
            speed = p.getSpeed()
            print(f"{OK}  Platform: {name:<14} speed={speed}")
        except Exception:
            if name == "CPU":
                print(f"{ERR}  Platform: {name:<14} NOT AVAILABLE")
                self.failures.append(f"OpenMM {name}")
            else:
                print(f"{WRN}  Platform: {name:<14} not available (GPU may not be present)")


def run_checks():
    c = SetupChecker()

    print(f"\n{BOLD}  Python Environment{RESET}")
    print(f"  Python version : {sys.version.split()[0]}")
    print(f"  Executable     : {sys.executable}")

    print(f"\n{BOLD}  Core MD Packages{RESET}")
    c.check_python_pkg("openmm",        "OpenMM",       "8.0.0")
    c.check_python_pkg("mdtraj",        "MDTraj",       "1.9.7")
    c.check_python_pkg("parmed",        "ParmEd",       "4.0.0", required=False)

    print(f"\n{BOLD}  Data & Numerics{RESET}")
    c.check_python_pkg("numpy",         "NumPy",        "1.24.0")
    c.check_python_pkg("pandas",        "Pandas",       "2.0.0")
    c.check_python_pkg("scipy",         "SciPy",        "1.11.0")
    c.check_python_pkg("yaml",          "PyYAML",       "6.0")
    c.check_python_pkg("click",         "Click",        "8.1.0", required=False)
    c.check_python_pkg("rich",          "Rich",                  required=False)

    print(f"\n{BOLD}  Visualisation{RESET}")
    c.check_python_pkg("matplotlib",    "Matplotlib",   "3.7.0")
    c.check_python_pkg("seaborn",       "Seaborn",      "0.12.0", required=False)

    print(f"\n{BOLD}  Machine Learning (optional){RESET}")
    c.check_python_pkg("sklearn",       "scikit-learn", "1.3.0",  required=False)

    print(f"\n{BOLD}  External CLI Tools{RESET}")
    c.check_cli("antechamber",  "Antechamber")
    c.check_cli("parmchk2",     "parmchk2")
    c.check_cli("tleap",        "tLEaP")
    c.check_cli("obabel",       "OpenBabel",  required=False)
    c.check_cli("pdb4amber",    "PDB4AMBER",  required=False)

    print(f"\n{BOLD}  OpenMM Platforms{RESET}")
    c.check_openmm_platform("CPU")
    c.check_openmm_platform("OpenCL")
    c.check_openmm_platform("CUDA")

    print(f"\n{BOLD}  Config File{RESET}")
    cfg_path = Path("config/config.yaml")
    if cfg_path.exists():
        print(f"{OK}  config/config.yaml   found")
        try:
            from utils.config_parser import load_config
            cfg = load_config(str(cfg_path))
            print(f"{OK}  Config parsed OK     project={cfg.project.name}")
        except Exception as e:
            print(f"{WRN}  Config parse warning: {e}")
    else:
        print(f"{WRN}  config/config.yaml   not found (copy from examples/)")

    # ── Summary ───────────────────────────────────────────────
    print(f"\n{'─'*52}")
    if c.failures:
        print(f"{RED}{BOLD}  ✗  {len(c.failures)} required package(s) missing:{RESET}")
        for f in c.failures:
            print(f"     • {f}")
        print(f"\n  Run: conda env create -f environment.yaml")
    if c.warnings:
        print(f"{YELLOW}  ⚠  {len(c.warnings)} optional item(s) not available{RESET}")
    if not c.failures:
        print(f"{GREEN}{BOLD}  ✓  All required dependencies satisfied!{RESET}")
    print()

    return len(c.failures) == 0


# ── pytest-compatible tests ───────────────────────────────────────────────────

def test_openmm_import():
    import openmm
    assert hasattr(openmm, "__version__")


def test_mdtraj_import():
    import mdtraj
    assert hasattr(mdtraj, "__version__")


def test_numpy_import():
    import numpy as np
    assert np.__version__


def test_pandas_import():
    import pandas as pd
    assert pd.__version__


def test_yaml_import():
    import yaml
    assert yaml


def test_matplotlib_import():
    import matplotlib
    assert matplotlib.__version__


def test_config_parser():
    sys.path.insert(0, str(Path(__file__).parent.parent))
    from utils.config_parser import Config
    cfg = Config()
    assert cfg.project.name is not None
    assert cfg.nvt_steps > 0
    assert cfg.npt_steps > 0


def test_config_load():
    sys.path.insert(0, str(Path(__file__).parent.parent))
    cfg_path = Path("config/config.yaml")
    if cfg_path.exists():
        from utils.config_parser import load_config
        cfg = load_config(str(cfg_path))
        assert cfg.project.name
        assert cfg.md.temperature > 0
        assert cfg.npt_steps > 0


if __name__ == "__main__":
    ok = run_checks()
    sys.exit(0 if ok else 1)
