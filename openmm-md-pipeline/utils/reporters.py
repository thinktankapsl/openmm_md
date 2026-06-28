"""
utils/reporters.py
==================
Custom OpenMM reporters for enhanced logging and checkpointing.
"""

import time
import numpy as np
from openmm import unit


class ProgressReporter:
    """
    Prints a tqdm-style progress bar + ETA to stdout during simulation.
    """

    def __init__(self, file, report_interval: int, total_steps: int, title: str = "MD"):
        self._out = file
        self._interval = report_interval
        self._total = total_steps
        self._title = title
        self._start = None
        self._step0 = None

    def describeNextReport(self, simulation):
        steps = self._interval - simulation.currentStep % self._interval
        return (steps, False, False, False, True)   # request energy

    def report(self, simulation, state):
        if self._start is None:
            self._start = time.time()
            self._step0 = simulation.currentStep
            return

        step = simulation.currentStep
        elapsed = time.time() - self._start
        done = step - self._step0
        remaining = self._total - done

        speed = done / elapsed if elapsed > 0 else 0           # steps/s
        ns_per_day = speed * 86400 * 2e-6                       # assuming 2 fs timestep
        eta = remaining / speed if speed > 0 else 0

        pct = 100 * done / self._total
        bar_len = 30
        filled = int(bar_len * done / self._total)
        bar = "█" * filled + "░" * (bar_len - filled)

        eta_str = time.strftime("%H:%M:%S", time.gmtime(eta))
        pe = state.getPotentialEnergy().value_in_unit(unit.kilojoule_per_mole)

        line = (f"\r  [{bar}] {pct:5.1f}%  "
                f"PE: {pe:.0f} kJ/mol  "
                f"Speed: {ns_per_day:.1f} ns/day  "
                f"ETA: {eta_str}")

        print(line, end="", flush=True, file=self._out)
        if done >= self._total:
            print(file=self._out)


class CheckpointReporter:
    """
    Saves OpenMM binary checkpoints and PDB snapshots at regular intervals.
    """

    def __init__(self, topology, file_prefix: str, interval: int, save_pdb: bool = True):
        from openmm.app import PDBFile
        self._top = topology
        self._prefix = file_prefix
        self._interval = interval
        self._save_pdb = save_pdb
        self._PDBFile = PDBFile

    def describeNextReport(self, simulation):
        steps = self._interval - simulation.currentStep % self._interval
        return (steps, True, False, False, False)

    def report(self, simulation, state):
        step = simulation.currentStep
        ns = step * 2e-6  # assuming 2 fs timestep

        # Binary checkpoint (fast resume)
        ckpt_path = f"{self._prefix}_{step:010d}.chk"
        simulation.saveCheckpoint(ckpt_path)

        # PDB snapshot
        if self._save_pdb:
            pdb_path = f"{self._prefix}_{step:010d}_{ns:.2f}ns.pdb"
            positions = state.getPositions()
            with open(pdb_path, "w") as f:
                self._PDBFile.writeFile(self._top, positions, f)

        print(f"\n  ↳ Checkpoint @ {ns:.2f} ns → {ckpt_path}")


class EnergyLogger:
    """
    Logs per-step energy components to a NumPy array for post-hoc analysis.
    Useful for detecting instabilities without writing to CSV.
    """

    def __init__(self, interval: int, max_steps: int):
        self._interval = interval
        self._n = max_steps // interval + 1
        self._steps = np.zeros(self._n, dtype=np.int64)
        self._pe    = np.zeros(self._n)
        self._ke    = np.zeros(self._n)
        self._temp  = np.zeros(self._n)
        self._idx   = 0

    def describeNextReport(self, simulation):
        steps = self._interval - simulation.currentStep % self._interval
        return (steps, False, False, True, True)   # velocities + energy

    def report(self, simulation, state):
        if self._idx >= self._n:
            return
        kJ = unit.kilojoule_per_mole
        self._steps[self._idx] = simulation.currentStep
        self._pe[self._idx]    = state.getPotentialEnergy().value_in_unit(kJ)
        self._ke[self._idx]    = state.getKineticEnergy().value_in_unit(kJ)
        self._temp[self._idx]  = (
            2 * state.getKineticEnergy().value_in_unit(kJ)
            / (3 * simulation.topology.getNumAtoms() * 8.314e-3)
        )
        self._idx += 1

    def to_dict(self) -> dict:
        n = self._idx
        return {
            "step":        self._steps[:n],
            "potential":   self._pe[:n],
            "kinetic":     self._ke[:n],
            "temperature": self._temp[:n],
        }
