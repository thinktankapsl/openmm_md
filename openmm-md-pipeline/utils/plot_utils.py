"""
utils/plot_utils.py
===================
Matplotlib helper functions for consistent, publication-quality plots.
"""

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import matplotlib.ticker as ticker
from matplotlib.gridspec import GridSpec
import numpy as np
from pathlib import Path
from typing import Optional, List, Tuple


# ── Style ─────────────────────────────────────────────────────────────────────
DARK_BG   = "#090d14"
AXES_BG   = "#0d1117"
EDGE_CLR  = "#21262d"
GRID_CLR  = "#21262d"
TEXT_CLR  = "#c9d1d9"
LABEL_CLR = "#8b949e"

PALETTE = [
    "#00e5b0",  # teal    — primary protein
    "#a78bfa",  # purple  — ligand
    "#f97316",  # orange  — energy / PE
    "#facc15",  # yellow  — temperature
    "#58a6ff",  # blue    — RMSF
    "#34d399",  # green   — density
    "#f85149",  # red     — warnings
]


def apply_dark_theme():
    """Set global matplotlib dark theme."""
    plt.rcParams.update({
        "figure.facecolor":    DARK_BG,
        "axes.facecolor":      AXES_BG,
        "axes.edgecolor":      EDGE_CLR,
        "axes.labelcolor":     LABEL_CLR,
        "axes.spines.top":     False,
        "axes.spines.right":   False,
        "text.color":          TEXT_CLR,
        "xtick.color":         LABEL_CLR,
        "ytick.color":         LABEL_CLR,
        "grid.color":          GRID_CLR,
        "grid.alpha":          0.5,
        "axes.grid":           True,
        "legend.facecolor":    AXES_BG,
        "legend.edgecolor":    EDGE_CLR,
        "legend.labelcolor":   LABEL_CLR,
        "font.size":           11,
        "axes.titlesize":      12,
        "axes.labelsize":      11,
        "xtick.labelsize":     9,
        "ytick.labelsize":     9,
    })


def save_fig(fig: plt.Figure, path: str, dpi: int = 300, fmt: str = "png"):
    """Save figure and close it."""
    fig.savefig(path, dpi=dpi, bbox_inches="tight", format=fmt,
                facecolor=fig.get_facecolor())
    plt.close(fig)
    print(f"  ✅ {path}")


def plot_rmsd(
    time_ns: np.ndarray,
    rmsd_protein: np.ndarray,
    rmsd_ligand: Optional[np.ndarray],
    out_path: str,
    dpi: int = 300,
    fmt: str = "png",
):
    """Plot RMSD vs time for protein (and optionally ligand)."""
    apply_dark_theme()
    nrows = 1 + (rmsd_ligand is not None)
    fig, axs = plt.subplots(nrows, 1, figsize=(12, 4.5 * nrows))
    if nrows == 1:
        axs = [axs]

    for ax, data, label, color in zip(
        axs,
        [rmsd_protein] + ([rmsd_ligand] if rmsd_ligand is not None else []),
        ["Protein Cα RMSD", "Ligand RMSD"],
        [PALETTE[0], PALETTE[1]],
    ):
        ax.plot(time_ns, data, color=color, lw=0.9, alpha=0.85)
        mean = data.mean()
        ax.axhline(mean, color=PALETTE[6], ls="--", lw=1.2,
                   label=f"Mean: {mean:.2f} Å")
        # Rolling average
        window = max(1, len(data) // 50)
        rolled = np.convolve(data, np.ones(window) / window, mode="valid")
        t_roll = time_ns[window - 1:]
        ax.plot(t_roll, rolled, color=color, lw=2, alpha=0.6, label="Rolling avg")
        ax.set_xlabel("Time (ns)")
        ax.set_ylabel("RMSD (Å)")
        ax.set_title(label)
        ax.legend(fontsize=9)

    fig.tight_layout()
    save_fig(fig, out_path, dpi=dpi, fmt=fmt)


def plot_rmsf(
    resids: List[int],
    rmsf: np.ndarray,
    out_path: str,
    threshold_sd: float = 1.0,
    dpi: int = 300,
    fmt: str = "png",
):
    """Plot per-residue RMSF with flexible region highlighting."""
    apply_dark_theme()
    fig, ax = plt.subplots(figsize=(14, 5))

    ax.plot(resids, rmsf, color=PALETTE[4], lw=1.2)
    ax.fill_between(resids, rmsf, alpha=0.18, color=PALETTE[4])

    mean, std = rmsf.mean(), rmsf.std()
    thresh = mean + threshold_sd * std
    flex_r = [(r, v) for r, v in zip(resids, rmsf) if v > thresh]
    if flex_r:
        fr, fv = zip(*flex_r)
        ax.scatter(fr, fv, color=PALETTE[2], s=14, zorder=5, label=f"Flexible (> {thresh:.1f} Å)")

    ax.axhline(mean, color=LABEL_CLR, ls=":", lw=0.9, label=f"Mean: {mean:.2f} Å")
    ax.set_xlabel("Residue Number")
    ax.set_ylabel("RMSF (Å)")
    ax.set_title("Per-Residue RMSF (Cα)")
    ax.legend(fontsize=9)

    fig.tight_layout()
    save_fig(fig, out_path, dpi=dpi, fmt=fmt)


def plot_thermodynamics(df, out_path: str, target_temp: float = 300.0,
                        dpi: int = 300, fmt: str = "png"):
    """4-panel thermodynamic properties plot."""
    apply_dark_theme()

    t = df.iloc[:, 1] / 1000  # ps → ns
    fig = plt.figure(figsize=(14, 10))
    gs = GridSpec(2, 2, figure=fig, hspace=0.4, wspace=0.3)

    panels = [
        (gs[0, 0], "Potential Energy (kJ/mole)", "PE (kJ/mol)",   PALETTE[2], None),
        (gs[0, 1], "Temperature (K)",             "Temperature (K)", PALETTE[3], target_temp),
        (gs[1, 0], "Volume (nm^3)",               "Volume (nm³)",  PALETTE[4], None),
        (gs[1, 1], "Density (g/mL)",             "Density (g/mL)", PALETTE[0], None),
    ]

    for gp, col, ylabel, clr, ref in panels:
        ax = fig.add_subplot(gp)
        if col not in df.columns:
            ax.text(0.5, 0.5, "No data", ha="center", va="center",
                    transform=ax.transAxes, color=LABEL_CLR)
            continue

        y = df[col].values
        ax.plot(t, y, color=clr, lw=0.7, alpha=0.85)
        # Rolling mean
        w = max(1, len(y) // 40)
        rm = np.convolve(y, np.ones(w) / w, mode="valid")
        ax.plot(t.values[w - 1:], rm, color=clr, lw=2, alpha=0.5)
        ax.axhline(y.mean(), color=LABEL_CLR, ls="--", lw=0.8, alpha=0.7,
                   label=f"Mean: {y.mean():.4g}")
        if ref is not None:
            ax.axhline(ref, color=PALETTE[6], ls=":", lw=1, label=f"Target: {ref}")
        ax.set(xlabel="Time (ns)", ylabel=ylabel)
        ax.legend(fontsize=8)
        ax.yaxis.set_major_formatter(ticker.ScalarFormatter(useMathText=True))

    fig.suptitle("Thermodynamic Properties", fontsize=13, color=TEXT_CLR, y=1.01)
    save_fig(fig, out_path, dpi=dpi, fmt=fmt)


def plot_pca(proj: np.ndarray, time_ns: np.ndarray,
             variance: np.ndarray, out_path: str,
             dpi: int = 300, fmt: str = "png"):
    """PCA scatter + scree plot."""
    apply_dark_theme()
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(13, 5))

    sc = ax1.scatter(proj[:, 0], proj[:, 1], c=time_ns, cmap="plasma", s=5, alpha=0.7)
    cb = fig.colorbar(sc, ax=ax1)
    cb.set_label("Time (ns)", fontsize=9, color=LABEL_CLR)
    cb.ax.yaxis.set_tick_params(color=LABEL_CLR)
    ax1.set(xlabel="PC1", ylabel="PC2", title="Conformational Sampling (PCA)")

    n = min(10, len(variance))
    ax2.bar(range(1, n + 1), variance[:n] * 100, color=PALETTE[0], edgecolor="none")
    ax2.plot(range(1, n + 1), np.cumsum(variance[:n]) * 100,
             "o-", color=PALETTE[2], ms=5, label="Cumulative")
    ax2.axhline(90, color=LABEL_CLR, ls="--", lw=0.8, label="90%")
    ax2.set(xlabel="Component", ylabel="Variance (%)", title="Explained Variance (Scree)")
    ax2.legend(fontsize=9)

    fig.tight_layout()
    save_fig(fig, out_path, dpi=dpi, fmt=fmt)


def plot_rg(time_ns: np.ndarray, rg: np.ndarray,
            out_path: str, dpi: int = 300, fmt: str = "png"):
    """Radius of gyration vs time."""
    apply_dark_theme()
    fig, ax = plt.subplots(figsize=(12, 4))
    ax.plot(time_ns, rg, color=PALETTE[5], lw=0.9, alpha=0.85)
    ax.axhline(rg.mean(), color=PALETTE[6], ls="--", lw=1.2,
               label=f"Mean: {rg.mean():.2f} Å")
    ax.set(xlabel="Time (ns)", ylabel="Rg (Å)", title="Radius of Gyration (protein)")
    ax.legend(fontsize=9)
    fig.tight_layout()
    save_fig(fig, out_path, dpi=dpi, fmt=fmt)


def plot_hbonds(time_ns: np.ndarray, n_hb: np.ndarray,
                out_path: str, dpi: int = 300, fmt: str = "png"):
    """Hydrogen bond count vs time."""
    apply_dark_theme()
    fig, ax = plt.subplots(figsize=(12, 4))
    ax.plot(time_ns, n_hb, color=PALETTE[4], lw=0.8, alpha=0.85)
    ax.axhline(np.mean(n_hb), color=PALETTE[6], ls="--", lw=1.2,
               label=f"Mean: {np.mean(n_hb):.1f}")
    ax.set(xlabel="Time (ns)", ylabel="# H-bonds", title="Hydrogen Bond Count")
    ax.legend(fontsize=9)
    fig.tight_layout()
    save_fig(fig, out_path, dpi=dpi, fmt=fmt)
