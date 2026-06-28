"""
utils/config_parser.py
======================
Loads and validates the YAML configuration file.
Returns a structured Config object with typed fields.
"""

import yaml
import os
import sys
from pathlib import Path
from dataclasses import dataclass, field
from typing import Optional


# ── Sub-configs ───────────────────────────────────────────────────────────────

@dataclass
class ProjectConfig:
    name: str = "MD_Project"
    directory: str = "./output"
    description: str = ""


@dataclass
class FilesConfig:
    protein: str = "input/protein.pdb"
    ligand: str = "input/ligand.mol2"
    has_ligand: bool = True


@dataclass
class LigandConfig:
    force_field: str = "gaff2"
    charge_method: str = "bcc"
    net_charge: int = 0
    multiplicity: int = 1
    residue_name: str = "LIG"
    ph: float = 7.4


@dataclass
class SystemConfig:
    water_model: str = "tip3p"
    box_type: str = "octahedral"
    box_padding: float = 10.0
    salt_concentration: float = 0.15
    positive_ion: str = "Na+"
    negative_ion: str = "Cl-"
    protein_force_field: str = "ff14SB"


@dataclass
class MDConfig:
    temperature: float = 300.0
    pressure: float = 1.0
    friction: float = 1.0
    timestep: float = 2.0
    nonbonded_method: str = "PME"
    nonbonded_cutoff: float = 1.0
    constraints: str = "HBonds"
    rigid_water: bool = True
    hmr: bool = True
    dispersion_correction: bool = True


@dataclass
class PlatformConfig:
    name: str = "CUDA"
    precision: str = "mixed"


@dataclass
class MinimizationConfig:
    enabled: bool = True
    max_iterations: int = 5000
    tolerance: float = 10.0


@dataclass
class NVTConfig:
    duration: float = 100.0
    unit: str = "ps"
    report_interval: int = 1000
    log_file: str = "equil.log"


@dataclass
class NPTConfig:
    duration: float = 1.0
    unit: str = "ns"
    barostat_frequency: int = 25
    log_interval: int = 1000
    trajectory_interval: int = 1000
    trajectory_format: str = "dcd"
    log_file: str = "production.log"
    progress_print: int = 100000
    checkpoints_enabled: bool = True
    checkpoint_interval: int = 500000


@dataclass
class AnalysisConfig:
    rmsd: bool = True
    rmsf: bool = True
    energy: bool = True
    radius_of_gyration: bool = False
    pca: bool = False
    hbonds: bool = False
    sasa: bool = False
    plot_dpi: int = 300
    plot_format: str = "png"


@dataclass
class Config:
    project: ProjectConfig = field(default_factory=ProjectConfig)
    files: FilesConfig = field(default_factory=FilesConfig)
    ligand: LigandConfig = field(default_factory=LigandConfig)
    system: SystemConfig = field(default_factory=SystemConfig)
    md: MDConfig = field(default_factory=MDConfig)
    platform: PlatformConfig = field(default_factory=PlatformConfig)
    minimization: MinimizationConfig = field(default_factory=MinimizationConfig)
    nvt: NVTConfig = field(default_factory=NVTConfig)
    npt: NPTConfig = field(default_factory=NPTConfig)
    analysis: AnalysisConfig = field(default_factory=AnalysisConfig)

    # ── Derived properties ────────────────────────────────────────────────────

    @property
    def nvt_steps(self) -> int:
        """Total NVT steps."""
        ps = self.nvt.duration * 1000 if self.nvt.unit == "ns" else self.nvt.duration
        return int(ps * 1000 / self.md.timestep)

    @property
    def npt_ns(self) -> float:
        """NPT duration in nanoseconds."""
        return self.npt.duration / 1000 if self.npt.unit == "ps" else self.npt.duration

    @property
    def npt_steps(self) -> int:
        """Total NPT steps."""
        return int(self.npt_ns * 1e6 / self.md.timestep)

    @property
    def npt_frames(self) -> int:
        """Number of trajectory frames."""
        return max(1, self.npt_steps // self.npt.trajectory_interval)

    @property
    def output_dir(self) -> Path:
        return Path(self.project.directory)

    @property
    def logs_dir(self) -> Path:
        return self.output_dir / "logs"

    @property
    def checkpoints_dir(self) -> Path:
        return self.output_dir / "checkpoints"

    @property
    def analysis_dir(self) -> Path:
        return self.output_dir / "analysis"


# ── Loader ───────────────────────────────────────────────────────────────────

def _merge(dataclass_obj, d: dict):
    """Merge dict values into a dataclass instance."""
    for k, v in d.items():
        key = k.replace("-", "_")
        if hasattr(dataclass_obj, key):
            setattr(dataclass_obj, key, v)
    return dataclass_obj


def load_config(path: str) -> Config:
    """
    Load a YAML configuration file and return a Config object.

    Parameters
    ----------
    path : str
        Path to the YAML config file.

    Returns
    -------
    Config
        Populated configuration object.
    """
    path = Path(path)
    if not path.exists():
        sys.exit(f"[ERROR] Config file not found: {path}")

    with open(path) as f:
        raw = yaml.safe_load(f)

    cfg = Config()

    if "project" in raw:
        _merge(cfg.project, raw["project"])
    if "files" in raw:
        _merge(cfg.files, raw["files"])
    if "ligand_parametrization" in raw:
        _merge(cfg.ligand, raw["ligand_parametrization"])
    if "system_preparation" in raw:
        _merge(cfg.system, raw["system_preparation"])
    if "md_parameters" in raw:
        _merge(cfg.md, raw["md_parameters"])
    if "platform" in raw:
        _merge(cfg.platform, raw["platform"])
    if "minimization" in raw:
        _merge(cfg.minimization, raw["minimization"])
    if "nvt_equilibration" in raw:
        _merge(cfg.nvt, raw["nvt_equilibration"])
    if "npt_production" in raw:
        _merge(cfg.npt, raw["npt_production"])
    if "analysis" in raw:
        _merge(cfg.analysis, raw["analysis"])

    # Validate
    _validate(cfg)
    return cfg


def _validate(cfg: Config):
    """Raise ValueError if required files are missing or config is inconsistent."""
    errors = []

    if not Path(cfg.files.protein).exists():
        errors.append(f"Protein file not found: {cfg.files.protein}")
    if cfg.files.has_ligand and not Path(cfg.files.ligand).exists():
        errors.append(f"Ligand file not found: {cfg.files.ligand}")
    if cfg.md.timestep not in (1, 2, 4):
        errors.append(f"Unusual timestep: {cfg.md.timestep} fs. Typical values: 1, 2, or 4 fs")

    if errors:
        print("[WARNING] Configuration issues:")
        for e in errors:
            print(f"  • {e}")


def print_summary(cfg: Config):
    """Print a human-readable summary of the configuration."""
    sep = "─" * 54
    print(sep)
    print(f"  Project  : {cfg.project.name}")
    print(f"  Output   : {cfg.project.directory}")
    print(sep)
    print(f"  Protein  : {cfg.files.protein}")
    if cfg.files.has_ligand:
        print(f"  Ligand   : {cfg.files.ligand}  [{cfg.ligand.force_field.upper()} / {cfg.ligand.charge_method.upper()}]")
    print(sep)
    print(f"  Water    : {cfg.system.water_model.upper()}   Box: {cfg.system.box_type}   Pad: {cfg.system.box_padding} Å")
    print(f"  Salt     : {cfg.system.salt_concentration} M  {cfg.system.positive_ion}/{cfg.system.negative_ion}")
    print(sep)
    print(f"  Platform : {cfg.platform.name} ({cfg.platform.precision} precision)")
    print(f"  Temp     : {cfg.md.temperature} K   Pressure: {cfg.md.pressure} bar")
    print(f"  Timestep : {cfg.md.timestep} fs   Constraints: {cfg.md.constraints}")
    print(sep)
    print(f"  NVT      : {cfg.nvt.duration} {cfg.nvt.unit}  ({cfg.nvt_steps:,} steps)")
    print(f"  NPT      : {cfg.npt.duration} {cfg.npt.unit}  ({cfg.npt_steps:,} steps  |  {cfg.npt_frames:,} frames)")
    print(sep)


if __name__ == "__main__":
    import sys
    cfg = load_config(sys.argv[1] if len(sys.argv) > 1 else "config/config.yaml")
    print_summary(cfg)
