#!/usr/bin/env python3
"""
scripts/03_md_simulation.py
============================
Full OpenMM MD simulation pipeline driven by a YAML config file.
Stages: energy minimization → NVT equilibration → NPT production.

Usage:
    python scripts/03_md_simulation.py --config config/config.yaml
    python scripts/03_md_simulation.py --config config/config.yaml --resume checkpoints/ckpt_0005000000.chk
"""

import sys
import os
import time
import argparse
import logging
from pathlib import Path

# ── CLI ──────────────────────────────────────────────────────────────────────
def parse_args():
    p = argparse.ArgumentParser(description="OpenMM MD Simulation Pipeline")
    p.add_argument("--config",  default="config/config.yaml", help="Path to YAML config")
    p.add_argument("--resume",  default=None,  help="Resume from checkpoint file (.chk)")
    p.add_argument("--skip-min", action="store_true", help="Skip minimization")
    p.add_argument("--skip-nvt", action="store_true", help="Skip NVT equilibration")
    p.add_argument("--platform", default=None, help="Override platform (CUDA/OpenCL/CPU)")
    return p.parse_args()

args = parse_args()

# ── Add project root to path ─────────────────────────────────────────────────
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from utils.config_parser import load_config, print_summary

cfg = load_config(args.config)
if args.platform:
    cfg.platform.name = args.platform

# ── Output directories ────────────────────────────────────────────────────────
cfg.output_dir.mkdir(parents=True, exist_ok=True)
cfg.logs_dir.mkdir(parents=True, exist_ok=True)
cfg.checkpoints_dir.mkdir(parents=True, exist_ok=True)

# ── Logging ───────────────────────────────────────────────────────────────────
log_path = cfg.logs_dir / "simulation.log"
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(message)s",
    datefmt="%H:%M:%S",
    handlers=[
        logging.FileHandler(log_path),
        logging.StreamHandler(sys.stdout),
    ],
)
log = logging.getLogger()

# ── OpenMM imports ────────────────────────────────────────────────────────────
try:
    from openmm.app import (
        AmberPrmtopFile, AmberInpcrdFile, PDBFile,
        StateDataReporter, DCDReporter, Simulation,
    )
    from openmm import (
        LangevinMiddleIntegrator, MonteCarloBarostat,
        Platform, NonbondedForce,
    )
    from openmm.unit import (
        kelvin, picosecond, femtoseconds, nanometer,
        bar, kilojoule_per_mole, amu,
    )
    # Constraint constants
    from openmm.app import PME, NoCutoff, CutoffPeriodic, LJPME
    from openmm.app import HBonds, AllBonds, HAngles
except ImportError as e:
    sys.exit(f"[ERROR] OpenMM not found: {e}\n  conda install -c conda-forge openmm")

# Optional XTC reporter
try:
    from mdtraj.reporters import XTCReporter
    _HAS_XTC = True
except ImportError:
    _HAS_XTC = False


SEP = "─" * 58

def section(title: str):
    log.info(SEP)
    log.info(f"  {title}")
    log.info(SEP)


# ═══════════════════════════════════════════════════════════════════
#  MAIN
# ═══════════════════════════════════════════════════════════════════
def main():
    t_wall = time.time()

    section(f"OpenMM MD Pipeline  |  {cfg.project.name}")
    print_summary(cfg)

    # ── 1. LOAD TOPOLOGY ──────────────────────────────────────────
    section("1 / 6  Load Topology & Coordinates")
    prmtop = AmberPrmtopFile("solvated.prmtop")
    inpcrd  = AmberInpcrdFile("solvated.inpcrd")
    n_atoms = prmtop.topology.getNumAtoms()
    n_res   = prmtop.topology.getNumResidues()
    log.info(f"  Atoms    : {n_atoms:,}")
    log.info(f"  Residues : {n_res:,}")

    # ── 2. CREATE SYSTEM ──────────────────────────────────────────
    section("2 / 6  Create OpenMM System")

    NB_METHODS = {
        "PME":             PME,
        "NoCutoff":        NoCutoff,
        "CutoffPeriodic":  CutoffPeriodic,
        "LJPME":           LJPME,
    }
    CONSTRAINT_MAP = {
        "HBonds":   HBonds,
        "AllBonds": AllBonds,
        "HAngles":  HAngles,
        "None":     None,
    }

    nb_method  = NB_METHODS.get(cfg.md.nonbonded_method, PME)
    constraint = CONSTRAINT_MAP.get(cfg.md.constraints, HBonds)

    create_kwargs = dict(
        nonbondedMethod  = nb_method,
        nonbondedCutoff  = cfg.md.nonbonded_cutoff * nanometer,
        constraints      = constraint,
        rigidWater       = cfg.md.rigid_water,
    )
    if cfg.md.hmr:
        create_kwargs["hydrogenMass"] = 1.5 * amu
        log.info("  H-mass repartitioning enabled (1.5 amu)")

    system = prmtop.createSystem(**create_kwargs)
    log.info(f"  Forces   : {system.getNumForces()}")

    if cfg.md.dispersion_correction:
        for i in range(system.getNumForces()):
            f = system.getForce(i)
            if isinstance(f, NonbondedForce):
                f.setUseDispersionCorrection(True)
        log.info("  Long-range dispersion correction: ON")

    # ── 3. INTEGRATOR & PLATFORM ─────────────────────────────────
    section("3 / 6  Integrator & Platform")

    temperature = cfg.md.temperature * kelvin
    friction    = cfg.md.friction    / picosecond
    timestep    = cfg.md.timestep    * femtoseconds

    integrator = LangevinMiddleIntegrator(temperature, friction, timestep)
    log.info(f"  Integrator : LangevinMiddle  dt={cfg.md.timestep} fs")
    log.info(f"  Temperature: {cfg.md.temperature} K   Friction: {cfg.md.friction} ps⁻¹")

    # Platform selection with fallback
    platform_order = [cfg.platform.name, "CUDA", "OpenCL", "CPU"]
    platform = None
    for pname in dict.fromkeys(platform_order):   # deduplicate, preserve order
        try:
            platform = Platform.getPlatformByName(pname)
            log.info(f"  Platform   : {pname} (precision={cfg.platform.precision})")
            break
        except Exception:
            log.info(f"  Platform   : {pname} not available, trying next…")

    if platform is None:
        sys.exit("[ERROR] No suitable platform found.")

    props = {}
    if platform.getName() in ("CUDA", "OpenCL"):
        props["Precision"] = cfg.platform.precision

    simulation = Simulation(prmtop.topology, system, integrator, platform, props)
    simulation.context.setPositions(inpcrd.positions)
    if inpcrd.boxVectors:
        simulation.context.setPeriodicBoxVectors(*inpcrd.boxVectors)
    simulation.context.setVelocitiesToTemperature(temperature)

    # Resume from checkpoint
    if args.resume:
        ckpt = Path(args.resume)
        if ckpt.exists():
            simulation.loadCheckpoint(str(ckpt))
            log.info(f"  Resumed from checkpoint: {ckpt}")
        else:
            log.warning(f"  Checkpoint not found: {ckpt}  — starting fresh")

    s0 = simulation.context.getState(getEnergy=True)
    log.info(f"  Initial PE : {s0.getPotentialEnergy()}")

    # ── 4. ENERGY MINIMIZATION ────────────────────────────────────
    if cfg.minimization.enabled and not args.skip_min:
        section("4 / 6  Energy Minimization")
        t_min = time.time()
        log.info(f"  Max iterations : {cfg.minimization.max_iterations}  "
                 f"Tolerance: {cfg.minimization.tolerance} kJ/mol/nm")

        simulation.minimizeEnergy(
            tolerance     = cfg.minimization.tolerance * kilojoule_per_mole,
            maxIterations = cfg.minimization.max_iterations,
        )

        sm = simulation.context.getState(getEnergy=True, getPositions=True)
        log.info(f"  Post-min PE    : {sm.getPotentialEnergy()}")
        log.info(f"  Time           : {time.time() - t_min:.1f} s")

        out_min = cfg.output_dir / "minimized.pdb"
        with open(out_min, "w") as fh:
            PDBFile.writeFile(prmtop.topology, sm.getPositions(), fh)
        log.info(f"  Saved → {out_min}")
    else:
        section("4 / 6  Energy Minimization  [SKIPPED]")

    # ── 5. NVT EQUILIBRATION ──────────────────────────────────────
    if not args.skip_nvt:
        section(f"5 / 6  NVT Equilibration  ({cfg.nvt.duration} {cfg.nvt.unit})")
        simulation.context.setVelocitiesToTemperature(temperature)

        nvt_log = cfg.logs_dir / cfg.nvt.log_file
        simulation.reporters.append(StateDataReporter(
            str(nvt_log), cfg.nvt.report_interval,
            step=True, time=True,
            potentialEnergy=True, kineticEnergy=True, totalEnergy=True,
            temperature=True, progress=True, speed=True,
            totalSteps=cfg.nvt_steps, separator=",",
        ))
        simulation.reporters.append(StateDataReporter(
            sys.stdout, max(1, cfg.nvt_steps // 10),
            step=True, temperature=True, potentialEnergy=True,
        ))

        log.info(f"  Steps : {cfg.nvt_steps:,}")
        t_nvt = time.time()
        simulation.step(cfg.nvt_steps)
        log.info(f"  Done  : {time.time() - t_nvt:.1f} s")

        eq_pos  = simulation.context.getState(getPositions=True).getPositions()
        out_eq  = cfg.output_dir / "equilibrated.pdb"
        with open(out_eq, "w") as fh:
            PDBFile.writeFile(prmtop.topology, eq_pos, fh)
        log.info(f"  Saved → {out_eq}")
    else:
        section("5 / 6  NVT Equilibration  [SKIPPED]")

    # ── 6. NPT PRODUCTION ─────────────────────────────────────────
    section(f"6 / 6  NPT Production  ({cfg.npt.duration} {cfg.npt.unit}  |  {cfg.npt_steps:,} steps)")

    barostat = MonteCarloBarostat(
        cfg.md.pressure * bar,
        temperature,
        cfg.npt.barostat_frequency,
    )
    system.addForce(barostat)
    simulation.context.reinitialize(preserveState=True)

    # Clear NVT reporters
    simulation.reporters.clear()

    # Production log
    prod_log = cfg.logs_dir / cfg.npt.log_file
    simulation.reporters.append(StateDataReporter(
        str(prod_log), cfg.npt.log_interval,
        step=True, time=True,
        potentialEnergy=True, kineticEnergy=True, totalEnergy=True,
        temperature=True, volume=True, density=True,
        progress=True, speed=True, remainingTime=True,
        totalSteps=cfg.npt_steps, separator=",",
    ))

    # Trajectory reporter
    traj_path = cfg.output_dir / f"trajectory.{cfg.npt.trajectory_format}"
    if cfg.npt.trajectory_format == "dcd":
        simulation.reporters.append(
            DCDReporter(str(traj_path), cfg.npt.trajectory_interval)
        )
    elif cfg.npt.trajectory_format == "xtc":
        if _HAS_XTC:
            simulation.reporters.append(
                XTCReporter(str(traj_path), cfg.npt.trajectory_interval)
            )
        else:
            log.warning("  MDTraj XTCReporter not available, falling back to DCD")
            traj_path = cfg.output_dir / "trajectory.dcd"
            simulation.reporters.append(
                DCDReporter(str(traj_path), cfg.npt.trajectory_interval)
            )

    # Stdout progress
    simulation.reporters.append(StateDataReporter(
        sys.stdout, cfg.npt.progress_print,
        step=True, potentialEnergy=True, temperature=True, density=True,
        progress=True, remainingTime=True, speed=True,
        totalSteps=cfg.npt_steps,
    ))

    log.info(f"  Trajectory: {traj_path}")
    log.info(f"  Frames    : {cfg.npt_frames:,}")
    log.info(f"  Log       : {prod_log}")

    TOTAL = cfg.npt_steps
    PINT  = cfg.npt.progress_print
    CINT  = cfg.npt.checkpoint_interval if cfg.npt.checkpoints_enabled else TOTAL + 1
    ckpt_prefix = str(cfg.checkpoints_dir / "ckpt")

    t_npt = time.time()
    for start in range(0, TOTAL, PINT):
        steps_now = min(PINT, TOTAL - start)
        simulation.step(steps_now)
        ns_done = (start + steps_now) * cfg.md.timestep * 1e-6

        if cfg.npt.checkpoints_enabled and (start + steps_now) % CINT == 0:
            step_id   = start + steps_now
            ckpt_file = f"{ckpt_prefix}_{step_id:010d}.chk"
            pdb_file  = f"{ckpt_prefix}_{step_id:010d}_{ns_done:.2f}ns.pdb"

            simulation.saveCheckpoint(ckpt_file)
            pos = simulation.context.getState(getPositions=True).getPositions()
            with open(pdb_file, "w") as fh:
                PDBFile.writeFile(prmtop.topology, pos, fh)
            log.info(f"  ↳ Checkpoint @ {ns_done:.2f} ns")

    log.info(f"  NPT done : {time.time() - t_npt:.1f} s")

    # Save final structure
    final_pos  = simulation.context.getState(getPositions=True).getPositions()
    out_final  = cfg.output_dir / "final.pdb"
    with open(out_final, "w") as fh:
        PDBFile.writeFile(prmtop.topology, final_pos, fh)

    wall = (time.time() - t_wall) / 3600
    log.info(SEP)
    log.info(f"  Simulation complete  |  wall time: {wall:.2f} h")
    log.info(f"  Trajectory → {traj_path}")
    log.info(f"  Final PDB  → {out_final}")
    log.info(SEP)


if __name__ == "__main__":
    main()
