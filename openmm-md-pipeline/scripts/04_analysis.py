#!/usr/bin/env python3
"""
scripts/04_analysis.py
=======================
Trajectory analysis using MDTraj. Generates publication-quality plots.
Analyses enabled/disabled via config YAML.

Usage:
    python scripts/04_analysis.py --config config/config.yaml
    python scripts/04_analysis.py --config config/config.yaml --traj output/trajectory.dcd
"""

import sys
import os
import argparse
import logging
from pathlib import Path

import numpy as np
import pandas as pd

# ── CLI ──────────────────────────────────────────────────────────────────────
def parse_args():
    p = argparse.ArgumentParser(description="MD Trajectory Analysis")
    p.add_argument("--config", default="config/config.yaml")
    p.add_argument("--traj",   default=None, help="Override trajectory path")
    p.add_argument("--ref",    default=None, help="Override reference PDB (default: equilibrated.pdb)")
    p.add_argument("--top",    default="solvated.prmtop", help="Topology file")
    return p.parse_args()

args = parse_args()

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from utils.config_parser import load_config, print_summary
from utils import plot_utils as pu

cfg = load_config(args.config)

# Resolve paths
traj_path = args.traj or str(cfg.output_dir / f"trajectory.{cfg.npt.trajectory_format}")
ref_path  = args.ref  or str(cfg.output_dir / "equilibrated.pdb")
top_path  = args.top

cfg.analysis_dir.mkdir(parents=True, exist_ok=True)

# ── Logging ───────────────────────────────────────────────────────────────────
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(message)s",
    datefmt="%H:%M:%S",
    handlers=[
        logging.FileHandler(cfg.logs_dir / "analysis.log"),
        logging.StreamHandler(sys.stdout),
    ],
)
log = logging.getLogger()

# ── MDTraj import ─────────────────────────────────────────────────────────────
try:
    import mdtraj as md
except ImportError:
    sys.exit("[ERROR] MDTraj not found.\n  conda install -c conda-forge mdtraj")

SEP = "─" * 54

def section(t): log.info(f"\n{SEP}\n  {t}\n{SEP}")


# ═══════════════════════════════════════════════════════════════════
#  MAIN
# ═══════════════════════════════════════════════════════════════════
def main():
    section(f"Trajectory Analysis  |  {cfg.project.name}")

    # ── Load trajectory ───────────────────────────────────────────
    if not Path(traj_path).exists():
        sys.exit(f"[ERROR] Trajectory not found: {traj_path}")
    if not Path(ref_path).exists():
        sys.exit(f"[ERROR] Reference PDB not found: {ref_path}")

    log.info(f"  Trajectory : {traj_path}")
    log.info(f"  Reference  : {ref_path}")
    log.info(f"  Topology   : {top_path}")

    traj = md.load(traj_path, top=top_path)
    ref  = md.load(ref_path)

    n_frames = traj.n_frames
    n_atoms  = traj.n_atoms
    t_max_ns = traj.time[-1] / 1000

    log.info(f"  Frames     : {n_frames:,}")
    log.info(f"  Atoms      : {n_atoms:,}")
    log.info(f"  Duration   : {t_max_ns:.3f} ns")

    # ── Atom selections ───────────────────────────────────────────
    ca_idx  = traj.topology.select("protein and name CA")
    bb_idx  = traj.topology.select("protein and backbone")
    lig_idx = traj.topology.select(f"resname {cfg.ligand.residue_name}")
    prot_idx= traj.topology.select("protein")

    log.info(f"  Cα atoms   : {len(ca_idx)}")
    log.info(f"  Ligand atoms: {len(lig_idx)}")

    t_ns = traj.time / 1000  # ps → ns

    dpi = cfg.analysis.plot_dpi
    fmt = cfg.analysis.plot_format

    def out(name): return str(cfg.analysis_dir / f"{name}.{fmt}")

    # ── RMSD ─────────────────────────────────────────────────────
    if cfg.analysis.rmsd:
        section("RMSD")
        t_aln    = traj.superpose(ref, atom_indices=ca_idx)
        rmsd_p   = md.rmsd(t_aln, ref, atom_indices=ca_idx) * 10   # nm→Å
        rmsd_bb  = md.rmsd(t_aln, ref, atom_indices=bb_idx) * 10
        rmsd_l   = md.rmsd(t_aln, ref, atom_indices=lig_idx) * 10 if len(lig_idx) else None

        log.info(f"  Protein Cα  RMSD  mean ± std : {rmsd_p.mean():.2f} ± {rmsd_p.std():.2f} Å")
        if rmsd_l is not None:
            log.info(f"  Ligand RMSD mean ± std : {rmsd_l.mean():.2f} ± {rmsd_l.std():.2f} Å")

        pu.plot_rmsd(t_ns, rmsd_p, rmsd_l, out("rmsd"), dpi=dpi, fmt=fmt)

        # Save RMSD data as CSV
        rmsd_df = pd.DataFrame({"time_ns": t_ns, "protein_ca_A": rmsd_p, "backbone_A": rmsd_bb})
        if rmsd_l is not None:
            rmsd_df["ligand_A"] = rmsd_l
        rmsd_df.to_csv(cfg.analysis_dir / "rmsd.csv", index=False)
        log.info(f"  Data → {cfg.analysis_dir}/rmsd.csv")

    # ── RMSF ─────────────────────────────────────────────────────
    if cfg.analysis.rmsf:
        section("RMSF")
        t_aln  = traj.superpose(ref, atom_indices=ca_idx)
        rmsf   = md.rmsf(t_aln, ref, atom_indices=ca_idx) * 10   # nm→Å
        resids = [traj.topology.atom(i).residue.resSeq for i in ca_idx]
        resnames= [traj.topology.atom(i).residue.name   for i in ca_idx]

        log.info(f"  Mean RMSF : {rmsf.mean():.2f} Å")
        log.info(f"  Max  RMSF : {rmsf.max():.2f} Å  (Res {resids[rmsf.argmax()]})")

        pu.plot_rmsf(resids, rmsf, out("rmsf"), dpi=dpi, fmt=fmt)

        rmsf_df = pd.DataFrame({"residue": resids, "resname": resnames, "rmsf_A": rmsf})
        rmsf_df.to_csv(cfg.analysis_dir / "rmsf.csv", index=False)
        log.info(f"  Data → {cfg.analysis_dir}/rmsf.csv")

    # ── Thermodynamics ───────────────────────────────────────────
    if cfg.analysis.energy:
        section("Energy & Thermodynamics")
        prod_log = cfg.logs_dir / cfg.npt.log_file
        if prod_log.exists():
            df = pd.read_csv(str(prod_log), comment="#")
            df.columns = [c.strip().strip('"') for c in df.columns]
            log.info(f"  Log rows   : {len(df):,}")
            pu.plot_thermodynamics(df, out("thermodynamics"),
                                   target_temp=cfg.md.temperature, dpi=dpi, fmt=fmt)
        else:
            log.warning(f"  Production log not found: {prod_log}")

    # ── Radius of gyration ────────────────────────────────────────
    if cfg.analysis.radius_of_gyration:
        section("Radius of Gyration")
        prot_traj = traj.atom_slice(prot_idx)
        rg = md.compute_rg(prot_traj) * 10   # nm→Å
        log.info(f"  Mean Rg : {rg.mean():.2f} ± {rg.std():.2f} Å")
        pu.plot_rg(t_ns, rg, out("rg"), dpi=dpi, fmt=fmt)
        pd.DataFrame({"time_ns": t_ns, "rg_A": rg}).to_csv(
            cfg.analysis_dir / "rg.csv", index=False)

    # ── PCA ───────────────────────────────────────────────────────
    if cfg.analysis.pca:
        section("Principal Component Analysis (PCA)")
        try:
            from sklearn.decomposition import PCA as skPCA
        except ImportError:
            log.warning("  scikit-learn not installed — skipping PCA")
        else:
            t_aln = traj.superpose(ref, atom_indices=ca_idx)
            xyz   = t_aln.xyz[:, ca_idx, :].reshape(n_frames, -1)
            pca   = skPCA(n_components=min(10, xyz.shape[1]))
            proj  = pca.fit_transform(xyz)

            var = pca.explained_variance_ratio_
            log.info(f"  PC1 variance : {var[0]*100:.1f}%")
            log.info(f"  PC2 variance : {var[1]*100:.1f}%")
            log.info(f"  Cumulative (3 PCs) : {sum(var[:3])*100:.1f}%")

            pu.plot_pca(proj, t_ns, var, out("pca"), dpi=dpi, fmt=fmt)

            pca_df = pd.DataFrame(proj[:, :5],
                                  columns=[f"PC{i+1}" for i in range(min(5, proj.shape[1]))])
            pca_df.insert(0, "time_ns", t_ns)
            pca_df.to_csv(cfg.analysis_dir / "pca.csv", index=False)

    # ── H-bonds ───────────────────────────────────────────────────
    if cfg.analysis.hbonds:
        section("Hydrogen Bond Analysis")
        try:
            n_hb = np.array([len(md.baker_hubbard(frame, periodic=True)) for frame in traj])
            log.info(f"  Mean H-bonds : {n_hb.mean():.1f} ± {n_hb.std():.1f}")
            pu.plot_hbonds(t_ns, n_hb, out("hbonds"), dpi=dpi, fmt=fmt)
            pd.DataFrame({"time_ns": t_ns, "n_hbonds": n_hb}).to_csv(
                cfg.analysis_dir / "hbonds.csv", index=False)
        except Exception as e:
            log.warning(f"  H-bond analysis failed: {e}")

    # ── SASA ─────────────────────────────────────────────────────
    if cfg.analysis.sasa:
        section("Solvent Accessible Surface Area (SASA)")
        try:
            import matplotlib
            matplotlib.use("Agg")
            import matplotlib.pyplot as plt
            pu.apply_dark_theme()

            sasa = md.shrake_rupley(traj.atom_slice(prot_idx)) * 100  # nm²→Å²
            sasa_total = sasa.sum(axis=1)
            log.info(f"  Mean SASA : {sasa_total.mean():.1f} ± {sasa_total.std():.1f} Å²")

            fig, ax = plt.subplots(figsize=(12, 4))
            ax.plot(t_ns, sasa_total, color=pu.PALETTE[4], lw=0.8, alpha=0.85)
            ax.axhline(sasa_total.mean(), color=pu.PALETTE[6], ls="--", lw=1.2,
                       label=f"Mean: {sasa_total.mean():.1f} Å²")
            ax.set(xlabel="Time (ns)", ylabel="SASA (Å²)",
                   title="Solvent Accessible Surface Area")
            ax.legend(fontsize=9)
            fig.tight_layout()
            pu.save_fig(fig, out("sasa"), dpi=dpi, fmt=fmt)

            pd.DataFrame({"time_ns": t_ns, "sasa_A2": sasa_total}).to_csv(
                cfg.analysis_dir / "sasa.csv", index=False)
        except Exception as e:
            log.warning(f"  SASA analysis failed: {e}")

    # ── Summary ───────────────────────────────────────────────────
    section("Analysis Complete")
    plots = list(cfg.analysis_dir.glob(f"*.{fmt}"))
    csvs  = list(cfg.analysis_dir.glob("*.csv"))
    log.info(f"  Output directory : {cfg.analysis_dir}")
    log.info(f"  Plots generated  : {len(plots)}")
    log.info(f"  CSV files saved  : {len(csvs)}")
    for p in sorted(plots):
        log.info(f"    {p.name}")


if __name__ == "__main__":
    main()
