import { useState } from "react";
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from "recharts";

/* ─── DETERMINISTIC MOCK DATA ──────────────────────────────────── */
const E_D = [...Array(200)].map((_, i) => ({
  t: +(i / 199).toFixed(3),
  pe: Math.round(-450000 + Math.sin(i * 0.08) * 4000 + Math.sin(i * 0.31) * 1500 + i * 20),
  ke: Math.round(25000 + Math.cos(i * 0.18) * 800 + Math.cos(i * 0.41) * 300),
  tmp: +(300 + Math.sin(i * 0.12) * 5 + Math.sin(i * 0.43) * 2).toFixed(1),
  den: +(0.9975 + Math.cos(i * 0.09) * 0.0018).toFixed(4),
}));

const R_D = [...Array(200)].map((_, i) => ({
  t: +(i / 199).toFixed(3),
  pr: Math.max(0, +(0.3 + Math.sin(i * 0.04) * 0.55 + Math.sin(i * 0.15) * 0.3 + Math.abs(Math.sin(i * 0.39)) * 0.15)).toFixed(3),
  li: Math.max(0, +(0.5 + Math.sin(i * 0.06) * 0.9 + Math.sin(i * 0.22) * 0.5 + Math.abs(Math.sin(i * 0.47)) * 0.2)).toFixed(3),
}));

const F_D = [...Array(220)].map((_, i) => ({
  r: i + 1,
  v: Math.max(0, +(0.45 + Math.sin(i * 0.06) * 0.28 + Math.abs(Math.sin(i * 0.19)) * 0.35
    + (i > 48 && i < 63 ? 1.7 : 0) + (i > 128 && i < 145 ? 1.4 : 0) + (i > 185 && i < 205 ? 1.1 : 0))).toFixed(3),
}));

/* ─── PRIMITIVES ────────────────────────────────────────────────── */
const S = {
  bg:    '#0a0e1a',
  side:  '#0d1117',
  card:  '#161b22',
  hover: '#1c2230',
  brd:   '#21262d',
  brd2:  '#30363d',
  teal:  '#00e5b0',
  purple:'#a78bfa',
  amber: '#f59e0b',
  red:   '#f85149',
  blue:  '#58a6ff',
  muted: '#484f58',
  sec:   '#7d8590',
  pri:   '#c9d1d9',
  txt:   '#e6edf3',
};

const inp = {
  width: '100%', background: S.bg, border: `1px solid ${S.brd}`,
  borderRadius: 6, padding: '7px 10px', fontSize: 12,
  color: S.txt, outline: 'none', fontFamily: 'inherit', boxSizing: 'border-box',
};

const Inp = ({ v, s, type = 'text', ...p }) => (
  <input value={v} onChange={e => s(e.target.value)} type={type} {...p}
    style={inp}
    onFocus={e => e.target.style.borderColor = S.teal}
    onBlur={e => e.target.style.borderColor = S.brd} />
);

const Sel = ({ v, s, opts }) => (
  <select value={v} onChange={e => s(e.target.value)}
    style={{ ...inp, cursor: 'pointer' }}
    onFocus={e => e.target.style.borderColor = S.teal}
    onBlur={e => e.target.style.borderColor = S.brd}>
    {opts.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
  </select>
);

const Tog = ({ v, s, label }) => (
  <label style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer', userSelect: 'none', marginBottom: 8 }}>
    <div onClick={() => s(!v)} style={{
      width: 36, height: 20, borderRadius: 10, position: 'relative',
      background: v ? S.teal : S.brd, transition: 'background .2s', cursor: 'pointer', flexShrink: 0,
    }}>
      <div style={{
        position: 'absolute', top: 3, left: v ? 18 : 3, width: 14, height: 14,
        borderRadius: 7, background: '#fff', transition: 'left .2s', boxShadow: '0 1px 3px rgba(0,0,0,.5)',
      }} />
    </div>
    <span style={{ fontSize: 12, color: S.pri }}>{label}</span>
  </label>
);

const Card = ({ title, icon, children, color }) => (
  <div style={{
    background: S.card, border: `1px solid ${color || S.brd}`,
    borderRadius: 10, padding: 16, marginBottom: 12,
  }}>
    {title && (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12, paddingBottom: 8, borderBottom: `1px solid ${S.brd}` }}>
        {icon && <span style={{ fontSize: 13 }}>{icon}</span>}
        <span style={{ fontSize: 10, fontWeight: 700, color: S.teal, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{title}</span>
      </div>
    )}
    {children}
  </div>
);

const FR = ({ label, hint, children }) => (
  <div style={{ marginBottom: 11 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
      <span style={{ fontSize: 10, color: S.teal, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>{label}</span>
      {hint && <span style={{ fontSize: 10, color: S.muted }}>{hint}</span>}
    </div>
    {children}
  </div>
);

const Grid2 = ({ children }) => <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>{children}</div>;
const Grid3 = ({ children }) => <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10 }}>{children}</div>;
const Grid4 = ({ children }) => <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 10 }}>{children}</div>;

const Pill = ({ children, color = S.teal }) => (
  <span style={{
    background: color + '1a', border: `1px solid ${color}44`, color,
    borderRadius: 4, padding: '2px 7px', fontSize: 10, fontWeight: 700,
  }}>{children}</span>
);

const Info = ({ children, type = 'info' }) => {
  const c = type === 'warn' ? S.amber : type === 'err' ? S.red : S.blue;
  return (
    <div style={{
      background: c + '12', border: `1px solid ${c}30`, borderRadius: 6,
      padding: '8px 12px', marginTop: 8, fontSize: 11, color: c + 'dd', lineHeight: 1.7,
    }}>{children}</div>
  );
};

const Mono = ({ children }) => (
  <div style={{
    background: '#090d14', borderRadius: 6, padding: '8px 12px', marginTop: 8,
    fontSize: 11, fontFamily: 'monospace', color: '#f0c040', border: `1px solid ${S.brd}`,
  }}>{children}</div>
);

const StatRow = ({ items }) => (
  <div style={{
    background: '#090d14', borderRadius: 6, padding: '8px 14px', marginTop: 8,
    fontSize: 11, fontFamily: 'monospace', border: `1px solid ${S.brd}`,
    display: 'flex', gap: 20, flexWrap: 'wrap', color: S.sec,
  }}>
    {items.map(([k, v]) => (
      <span key={k}><span style={{ color: S.teal }}>{k}: </span>{v}</span>
    ))}
  </div>
);

const CodeView = ({ code }) => {
  const [ok, setOk] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      <button onClick={() => { navigator.clipboard?.writeText(code); setOk(true); setTimeout(() => setOk(false), 2000); }}
        style={{
          position: 'absolute', top: 10, right: 10, zIndex: 2,
          background: ok ? '#1a4a3a' : '#21262d', border: `1px solid ${ok ? S.teal : S.brd2}`,
          color: ok ? S.teal : S.sec, borderRadius: 5, padding: '3px 10px', fontSize: 11, cursor: 'pointer',
        }}>
        {ok ? '✓ Copied' : '⎘ Copy'}
      </button>
      <pre style={{
        background: '#090d14', borderRadius: 8, padding: 16, fontSize: 11,
        color: '#7ee787', overflowX: 'auto', overflowY: 'auto', maxHeight: 460,
        fontFamily: "'JetBrains Mono','Fira Code','Courier New',monospace",
        border: `1px solid ${S.brd}`, lineHeight: 1.55, margin: 0,
      }}>{code}</pre>
    </div>
  );
};

/* ─── STEPS ─────────────────────────────────────────────────────── */
const STEPS = [
  { icon: '🔧', label: 'Project Setup' },
  { icon: '📁', label: 'Input Files' },
  { icon: '⚗️', label: 'Ligand Param.' },
  { icon: '💧', label: 'System Prep.' },
  { icon: '⚡', label: 'Force Field' },
  { icon: '🔽', label: 'Minimization' },
  { icon: '🌡️', label: 'NVT Equil.' },
  { icon: '🔄', label: 'NPT Prod.' },
  { icon: '📊', label: 'Analysis' },
  { icon: '💻', label: 'Scripts' },
];

/* ─── MAIN APP ──────────────────────────────────────────────────── */
export default function MDGui() {
  /* navigation */
  const [pg, setPg]       = useState(0);
  const [done, setDone]   = useState(new Set());
  const [vCode, setVCode] = useState(false);
  const [sTab, setSTab]   = useState('Simulation');

  /* pipeline state */
  const [proj, setProj] = useState({ name: 'MD_Project_001', dir: '/home/user/md_sim', desc: 'Protein-ligand MD study' });
  const [files, setFiles] = useState({ prot: 'protein.pdb', lig: 'ligand.mol2', fmt: 'pdb', hasLig: true });
  const [lp, setLp] = useState({ ff: 'gaff2', ch: 'bcc', nc: '0', mul: '1', res: 'LIG', pH: '7.4' });
  const [sp, setSp] = useState({ water: 'tip3p', box: 'octahedral', pad: '10', salt: '0.15', pos: 'Na+', neg: 'Cl-', pff: 'ff14SB' });
  const [ff, setFF] = useState({ nb: 'PME', cut: '1.0', con: 'HBonds', rw: true, dc: true, hmr: true });
  const [mn, setMn] = useState({ on: true, iter: '5000', tol: '10', save: true });
  const [nvt, setNvt] = useState({ dur: '100', unit: 'ps', temp: '300', fric: '1', ts: '2', li: '1000', lf: 'equil.log' });
  const [npt, setNpt] = useState({ dur: '1', unit: 'ns', pres: '1', bf: '25', li: '1000', ti: '1000', tf: 'dcd', lf: 'production.log', ckpt: true, ci: '500000', pf: '100000', plat: 'CUDA', prec: 'mixed' });
  const [an, setAn] = useState({ rmsd: true, rmsf: true, energy: true, den: true, hb: false, sasa: false, pca: false, rg: false });

  /* derived */
  const nvtPs    = nvt.unit === 'ns' ? parseFloat(nvt.dur || 0) * 1000 : parseFloat(nvt.dur || 0);
  const nvtSteps = Math.round(nvtPs * 1000 / parseFloat(nvt.ts || 2));
  const nptNs    = npt.unit === 'ps' ? parseFloat(npt.dur || 0) / 1000 : parseFloat(npt.dur || 0);
  const nptSteps = Math.round(nptNs * 1e6 / 2);
  const nptFrames = Math.max(1, Math.round(nptSteps / parseInt(npt.ti || 1000)));

  const goNext = () => { setDone(p => new Set([...p, pg])); setPg(p => Math.min(p + 1, 9)); setVCode(false); };
  const goPrev = () => { setPg(p => Math.max(p - 1, 0)); setVCode(false); };

  /* ── CODE GENERATION ────────────────────────────────────────── */
  const CODE = {
    Project: `#!/bin/bash
# ============================================================
#  PROJECT INIT : ${proj.name}
#  DIRECTORY    : ${proj.dir}
#  DESCRIPTION  : ${proj.desc}
# ============================================================
set -euo pipefail

mkdir -p "${proj.dir}"/{input,output,logs,analysis,checkpoints}
cd "${proj.dir}"

cat > README.md << 'EOF'
# ${proj.name}
${proj.desc}

## Directory structure
    input/            Raw PDB, ligand files
    output/           Minimized, equilibrated, final PDB + trajectory
    logs/             CSV log files from simulation
    checkpoints/      Periodic .pdb / .chk snapshots
    analysis/         Plots and analysis outputs
EOF

echo "✅ Project '${proj.name}' ready at '${proj.dir}'"`,

    'Lig. Param': `#!/bin/bash
# ============================================================
#  LIGAND PARAMETRIZATION
#  Force field   : ${lp.ff.toUpperCase()}
#  Charge method : ${lp.ch.toUpperCase()}
#  Net charge    : ${lp.nc}    Multiplicity: ${lp.mul}
#  Residue name  : ${lp.res}    pH: ${lp.pH}
# ============================================================
set -euo pipefail

# ── Step 1 : convert to mol2 (if needed) ──────────────────
echo "[1/4] Converting ligand to mol2..."
obabel ${files.lig} -O ligand.mol2 -h --gen3D

# ── Step 2 : Antechamber — atom types + partial charges ───
echo "[2/4] Running Antechamber (${lp.ch.toUpperCase()} charges)..."
antechamber \\
    -i  ligand.mol2           \\
    -fi mol2                  \\
    -o  ligand_${lp.ff}.mol2  \\
    -fo mol2                  \\
    -c  ${lp.ch}              \\
    -nc ${lp.nc}              \\
    -m  ${lp.mul}             \\
    -at ${lp.ff}              \\
    -rn ${lp.res}             \\
    -pf y  -s 2

# ── Step 3 : parmchk2 — missing force field parameters ────
echo "[3/4] Generating FRCMOD file..."
parmchk2 \\
    -i ligand_${lp.ff}.mol2  \\
    -f mol2                  \\
    -o ligand.frcmod         \\
    -s ${lp.ff}

# ── Step 4 : verify charge sum ────────────────────────────
echo "[4/4] Verifying partial charge sum..."
python3 - << 'PYEOF'
import re
txt     = open('ligand_${lp.ff}.mol2').read()
charges = [float(x) for x in re.findall(r'\\S+\\s+([\\d.-]+)\\s*$', txt, re.M)]
total   = sum(charges)
print(f"  Partial charge sum  : {total:.4f}")
print(f"  Expected net charge : ${lp.nc}")
print(f"  Status : {'OK' if abs(total-${lp.nc})<0.01 else 'WARNING - mismatch!'}")
PYEOF

echo ""
echo "✅ Ligand parametrization complete"
echo "   ligand_${lp.ff}.mol2  — parametrized mol2"
echo "   ligand.frcmod         — missing parameters"`,

    'System Prep': `# ============================================================
#  SYSTEM PREPARATION via tLEaP
#  Water   : ${sp.water.toUpperCase()}   Box: ${sp.box}   Padding: ${sp.pad} Å
#  Salt    : ${sp.salt} M  ${sp.pos} / ${sp.neg}
#  Protein : ${sp.pff}   Ligand FF: ${lp.ff.toUpperCase()}
# ============================================================

cat > tleap_prep.in << 'TLEAP'
# ── Force fields ─────────────────────────────────────────
source leaprc.protein.${sp.pff}
source leaprc.water.${sp.water}
source leaprc.${lp.ff}

# ── Missing parameters for ligand ────────────────────────
loadamberparams ligand.frcmod

# ── Load protein ─────────────────────────────────────────
protein = loadpdb ${files.prot}
check protein

# ── Load parametrized ligand ─────────────────────────────
${lp.res} = loadmol2 ligand_${lp.ff}.mol2
check ${lp.res}

# ── Assemble complex ──────────────────────────────────────
complex = combine {protein ${lp.res}}

# ── Solvate (${sp.box}) ───────────────────────────────────
solvateoct complex ${sp.water.toUpperCase()}BOX ${sp.pad}

# ── Neutralize, then add salt to ${sp.salt} M ─────────────
addions  complex ${sp.pos.replace(/\+/g, '')} 0
addions  complex ${sp.neg.replace(/-/g, '')} 0
addions2 complex ${sp.pos.replace(/\+/g, '')} ${sp.neg.replace(/-/g, '')} ${sp.salt}

# ── Summary & sanity check ───────────────────────────────
charge complex
check  complex

# ── Save AMBER files ─────────────────────────────────────
saveamberparm complex solvated.prmtop solvated.inpcrd
savepdb       complex solvated_preview.pdb
quit
TLEAP

tleap -f tleap_prep.in | tee tleap_prep.log
echo "✅ solvated.prmtop + solvated.inpcrd ready"`,

    Simulation: `#!/usr/bin/env python3
# ============================================================
#  OpenMM MD SIMULATION PIPELINE
#  Project  : ${proj.name}
#  Platform : ${npt.plat} | Precision: ${npt.prec}
#  NVT      : ${nvt.dur} ${nvt.unit} (${nvtSteps.toLocaleString()} steps)
#  NPT      : ${npt.dur} ${npt.unit} (${nptSteps.toLocaleString()} steps)
#  Temp     : ${nvt.temp} K   Pressure: ${npt.pres} bar
# ============================================================

from openmm.app import *
from openmm import *
from openmm.unit import *
from sys import stdout
import time, os

os.makedirs('output',      exist_ok=True)
os.makedirs('logs',        exist_ok=True)
os.makedirs('checkpoints', exist_ok=True)

t0  = time.time()
SEP = '─' * 56

# ╔══════════════════════════════════════════════════════════╗
# ║  1. LOAD TOPOLOGY & COORDINATES                         ║
# ╚══════════════════════════════════════════════════════════╝
print(SEP); print(f"  OpenMM Pipeline | ${proj.name}"); print(SEP)

prmtop = AmberPrmtopFile('solvated.prmtop')
inpcrd = AmberInpcrdFile('solvated.inpcrd')
print(f"  Atoms    : {prmtop.topology.getNumAtoms():,}")
print(f"  Residues : {prmtop.topology.getNumResidues():,}")

# ╔══════════════════════════════════════════════════════════╗
# ║  2. CREATE OpenMM SYSTEM                                ║
# ╚══════════════════════════════════════════════════════════╝
system = prmtop.createSystem(
    nonbondedMethod = ${ff.nb},
    nonbondedCutoff = ${ff.cut}*nanometer,
    constraints     = ${ff.con},
    rigidWater      = ${ff.rw},${ff.hmr ? `
    hydrogenMass    = 1.5*amu,       # H-mass repartitioning` : ''}
)
${ff.dc ? `# Apply long-range dispersion correction
for i in range(system.getNumForces()):
    f = system.getForce(i)
    if isinstance(f, NonbondedForce):
        f.setUseDispersionCorrection(True)` : ''}

# ╔══════════════════════════════════════════════════════════╗
# ║  3. INTEGRATOR & PLATFORM                               ║
# ╚══════════════════════════════════════════════════════════╝
temperature = ${nvt.temp}*kelvin
friction    = ${nvt.fric}/picosecond
timestep    = ${nvt.ts}*femtoseconds

integrator = LangevinMiddleIntegrator(temperature, friction, timestep)
platform   = Platform.getPlatformByName('${npt.plat}')
properties = {'Precision': '${npt.prec}'}

simulation = Simulation(prmtop.topology, system, integrator, platform, properties)
simulation.context.setPositions(inpcrd.positions)
if inpcrd.boxVectors:
    simulation.context.setPeriodicBoxVectors(*inpcrd.boxVectors)
simulation.context.setVelocitiesToTemperature(temperature)

s0 = simulation.context.getState(getEnergy=True)
print(f"  Initial PE : {s0.getPotentialEnergy():.2f}")

# ╔══════════════════════════════════════════════════════════╗
# ║  4. ENERGY MINIMIZATION                                 ║
# ╚══════════════════════════════════════════════════════════╝
${mn.on ? `print(f"\\n[1/3] Energy Minimization  (tol={mn.tol} kJ/mol, maxIter={mn.iter})")
simulation.minimizeEnergy(
    tolerance     = ${mn.tol}*kilojoule/mole,
    maxIterations = ${mn.iter}
)
sm = simulation.context.getState(getEnergy=True, getPositions=True)
print(f"  Post-min PE : {sm.getPotentialEnergy():.2f}")
${mn.save ? `PDBFile.writeFile(prmtop.topology, sm.getPositions(),
                 open('output/minimized.pdb', 'w'))
print("  → output/minimized.pdb")` : ''}` : '# Minimization skipped'}

# ╔══════════════════════════════════════════════════════════╗
# ║  5. NVT EQUILIBRATION  (${nvt.dur} ${nvt.unit} = ${nvtSteps.toLocaleString()} steps)        ║
# ╚══════════════════════════════════════════════════════════╝
print(f"\\n[2/3] NVT Equilibration  (${nvt.dur} ${nvt.unit}  |  ${nvtSteps.toLocaleString()} steps)")
simulation.context.setVelocitiesToTemperature(temperature)

NVT_STEPS = ${nvtSteps}
simulation.reporters.append(StateDataReporter(
    'logs/${nvt.lf}', ${nvt.li},
    step=True, time=True, potentialEnergy=True, kineticEnergy=True,
    totalEnergy=True, temperature=True, progress=True, speed=True,
    totalSteps=NVT_STEPS, separator=','
))
simulation.reporters.append(StateDataReporter(
    stdout, ${Math.max(1, Math.round(nvtSteps / 10))},
    step=True, temperature=True, potentialEnergy=True
))
simulation.step(NVT_STEPS)

eq = simulation.context.getState(getPositions=True).getPositions()
PDBFile.writeFile(prmtop.topology, eq, open('output/equilibrated.pdb', 'w'))
print("  → output/equilibrated.pdb")

# ╔══════════════════════════════════════════════════════════╗
# ║  6. NPT PRODUCTION  (${npt.dur} ${npt.unit} = ${nptSteps.toLocaleString()} steps)           ║
# ╚══════════════════════════════════════════════════════════╝
print(f"\\n[3/3] NPT Production Run  (${npt.dur} ${npt.unit}  |  ${nptSteps.toLocaleString()} steps)")

barostat = MonteCarloBarostat(${npt.pres}*bar, temperature, ${npt.bf})
system.addForce(barostat)
simulation.context.reinitialize(preserveState=True)

simulation.reporters.clear()
simulation.reporters.append(StateDataReporter(
    'logs/${npt.lf}', ${npt.li},
    step=True, time=True, potentialEnergy=True, kineticEnergy=True,
    totalEnergy=True, temperature=True, volume=True, density=True,
    progress=True, speed=True, remainingTime=True,
    totalSteps=${nptSteps}, separator=','
))
simulation.reporters.append(
    ${npt.tf === 'dcd' ? `DCDReporter('output/trajectory.dcd', ${npt.ti})` : `XTCReporter('output/trajectory.xtc', ${npt.ti})`}
)
simulation.reporters.append(StateDataReporter(
    stdout, ${npt.pf}, step=True, potentialEnergy=True, temperature=True,
    density=True, progress=True, remainingTime=True, speed=True,
    totalSteps=${nptSteps}
))

TOTAL = ${nptSteps}
PINT  = int(${npt.pf})
CINT  = int(${npt.ci})

for s in range(0, TOTAL, PINT):
    simulation.step(PINT)
    ns = (s + PINT) * 2e-6
    ${npt.ckpt ? `if (s + PINT) % CINT == 0:
        pos = simulation.context.getState(getPositions=True).getPositions()
        PDBFile.writeFile(prmtop.topology, pos,
            open(f'checkpoints/ckpt_{ns:.2f}ns.pdb', 'w'))
        simulation.saveCheckpoint(f'checkpoints/ckpt_{ns:.2f}ns.chk')
        print(f"  ↳ Checkpoint @ {ns:.2f} ns")` : 'pass  # checkpoints disabled'}

final = simulation.context.getState(getPositions=True).getPositions()
PDBFile.writeFile(prmtop.topology, final, open('output/final.pdb', 'w'))

elapsed = (time.time() - t0) / 3600
print(f"\\n{SEP}")
print(f"  Simulation complete in {elapsed:.2f} h")
print(f"  Trajectory  → output/trajectory.${npt.tf}")
print(f"  Final PDB   → output/final.pdb")
print(SEP)`,

    Analysis: `#!/usr/bin/env python3
# ============================================================
#  TRAJECTORY ANALYSIS  |  ${proj.name}
# ============================================================
import mdtraj as md
import numpy as np
import pandas as pd
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.gridspec import GridSpec
import os

os.makedirs('analysis', exist_ok=True)
plt.rcParams.update({
    'figure.facecolor': '#090d14', 'axes.facecolor': '#0d1117',
    'axes.edgecolor': '#21262d', 'text.color': '#c9d1d9',
    'axes.labelcolor': '#8b949e', 'xtick.color': '#8b949e',
    'ytick.color': '#8b949e', 'grid.color': '#21262d', 'grid.alpha': 0.6,
    'axes.grid': True, 'axes.spines.top': False, 'axes.spines.right': False,
})
COLORS = ['#00e5b0', '#a78bfa', '#f97316', '#facc15', '#60a5fa', '#34d399']

print("Loading trajectory...")
traj = md.load('output/trajectory.${npt.tf}', top='solvated.prmtop')
ref  = md.load('output/equilibrated.pdb')
print(f"  Frames   : {traj.n_frames}")
print(f"  Atoms    : {traj.n_atoms}")
print(f"  Duration : {traj.time[-1]/1000:.2f} ns")

ca_idx  = traj.topology.select('protein and name CA')
lig_idx = traj.topology.select('resname ${lp.res}')
t_ns    = traj.time / 1000  # ps → ns

${an.rmsd ? `
# ─── RMSD ────────────────────────────────────────────────
print("\\nComputing RMSD...")
t_aln  = traj.superpose(ref, atom_indices=ca_idx)
r_prot = md.rmsd(t_aln, ref, atom_indices=ca_idx) * 10   # nm → Å
r_lig  = md.rmsd(t_aln, ref, atom_indices=lig_idx) * 10 if len(lig_idx) else None

nax = 1 + (r_lig is not None)
fig, axs = plt.subplots(nax, 1, figsize=(12, 5*nax), squeeze=False)

axs[0,0].plot(t_ns, r_prot, color=COLORS[0], lw=0.8, alpha=0.85)
axs[0,0].axhline(r_prot.mean(), color='#e05252', ls='--', lw=1.2,
                  label=f'Mean: {r_prot.mean():.2f} Å')
axs[0,0].set(xlabel='Time (ns)', ylabel='RMSD (Å)', title='Protein Cα RMSD')
axs[0,0].legend(fontsize=9)

if r_lig is not None:
    axs[1,0].plot(t_ns, r_lig, color=COLORS[1], lw=0.8, alpha=0.85)
    axs[1,0].axhline(r_lig.mean(), color='#e05252', ls='--', lw=1.2,
                      label=f'Mean: {r_lig.mean():.2f} Å')
    axs[1,0].set(xlabel='Time (ns)', ylabel='RMSD (Å)',
                  title=f'Ligand (${lp.res}) RMSD (after protein alignment)')
    axs[1,0].legend(fontsize=9)

plt.tight_layout()
plt.savefig('analysis/rmsd.png', dpi=300, bbox_inches='tight')
print("  ✅ analysis/rmsd.png")` : ''}

${an.rmsf ? `
# ─── RMSF ────────────────────────────────────────────────
print("Computing RMSF...")
t_aln  = traj.superpose(ref, atom_indices=ca_idx)
rmsf   = md.rmsf(t_aln, ref, atom_indices=ca_idx) * 10
resids = [traj.topology.atom(i).residue.resSeq for i in ca_idx]

thresh = rmsf.mean() + rmsf.std()
fig, ax = plt.subplots(figsize=(14, 5))
ax.plot(resids, rmsf, color=COLORS[0], lw=1.2)
ax.fill_between(resids, rmsf, alpha=0.18, color=COLORS[0])
flex_r = [(r, v) for r, v in zip(resids, rmsf) if v > thresh]
if flex_r:
    ax.scatter(*zip(*flex_r), color=COLORS[2], s=14, zorder=5,
               label=f'High flexibility (>{thresh:.1f} Å)')
ax.axhline(rmsf.mean(), color='#7d8590', ls=':', lw=1)
ax.set(xlabel='Residue Number', ylabel='RMSF (Å)', title='Per-Residue RMSF (Cα)')
ax.legend(fontsize=9)
plt.tight_layout()
plt.savefig('analysis/rmsf.png', dpi=300, bbox_inches='tight')
print("  ✅ analysis/rmsf.png")` : ''}

${an.energy ? `
# ─── THERMODYNAMICS ──────────────────────────────────────
print("Plotting thermodynamics...")
df = pd.read_csv('logs/${npt.lf}', comment='#')
df.columns = [c.strip().strip('"') for c in df.columns]
t = df.iloc[:, 1] / 1000  # ps → ns

fig = plt.figure(figsize=(14, 10))
gs  = GridSpec(2, 2, figure=fig, hspace=0.4, wspace=0.3)
panels = [
    (gs[0,0], 'Potential Energy (kJ/mole)', 'PE (kJ/mol)',    COLORS[2]),
    (gs[0,1], 'Temperature (K)',            'Temperature (K)', COLORS[3]),
    (gs[1,0], 'Volume (nm^3)',              'Volume (nm³)',    COLORS[4]),
    (gs[1,1], 'Density (g/mL)',            'Density (g/mL)',  COLORS[0]),
]
for gp, col, ylabel, clr in panels:
    ax = fig.add_subplot(gp)
    if col in df.columns:
        ax.plot(t, df[col], color=clr, lw=0.7, alpha=0.85)
        ax.axhline(df[col].mean(), color='#8b949e', ls='--', lw=0.9, alpha=0.7,
                   label=f'Mean: {df[col].mean():.4g}')
        ax.set(xlabel='Time (ns)', ylabel=ylabel)
        ax.legend(fontsize=8)
fig.suptitle('Thermodynamic Properties', fontsize=13, color='#c9d1d9')
plt.savefig('analysis/thermodynamics.png', dpi=300, bbox_inches='tight')
print("  ✅ analysis/thermodynamics.png")` : ''}

${an.pca ? `
# ─── PCA ─────────────────────────────────────────────────
print("Running PCA on Cα coordinates...")
from sklearn.decomposition import PCA as skPCA
t_aln = traj.superpose(ref, atom_indices=ca_idx)
xyz   = t_aln.xyz[:, ca_idx, :].reshape(traj.n_frames, -1)
pca   = skPCA(n_components=3); proj = pca.fit_transform(xyz)

fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 5))
sc = ax1.scatter(proj[:,0], proj[:,1], c=t_ns, cmap='plasma', s=5, alpha=0.7)
cb = plt.colorbar(sc, ax=ax1); cb.set_label('Time (ns)', fontsize=9)
ax1.set(xlabel='PC1', ylabel='PC2', title='Conformational Sampling (PCA)')
ax2.bar(range(1, 6), pca.explained_variance_ratio_[:5]*100,
        color=COLORS[0], edgecolor='none')
ax2.set(xlabel='Component', ylabel='Variance (%)', title='Explained Variance')
plt.tight_layout()
plt.savefig('analysis/pca.png', dpi=300, bbox_inches='tight')
print("  ✅ analysis/pca.png")` : ''}

${an.hb ? `
# ─── H-BONDS ─────────────────────────────────────────────
print("Analyzing hydrogen bonds...")
n_hb = [len(md.baker_hubbard(frame, periodic=True)) for frame in traj]
fig, ax = plt.subplots(figsize=(12, 4))
ax.plot(t_ns, n_hb, color=COLORS[4], lw=0.8, alpha=0.85)
ax.axhline(np.mean(n_hb), color='#e05252', ls='--', lw=1.2,
           label=f'Mean: {np.mean(n_hb):.1f}')
ax.set(xlabel='Time (ns)', ylabel='# H-bonds', title='Hydrogen Bond Count')
ax.legend(fontsize=9); plt.tight_layout()
plt.savefig('analysis/hbonds.png', dpi=300, bbox_inches='tight')
print("  ✅ analysis/hbonds.png")` : ''}

${an.rg ? `
# ─── RADIUS OF GYRATION ──────────────────────────────────
print("Computing radius of gyration...")
pidx = traj.topology.select('protein')
rg   = md.compute_rg(traj.atom_slice(pidx)) * 10  # nm → Å
fig, ax = plt.subplots(figsize=(12, 4))
ax.plot(t_ns, rg, color=COLORS[5], lw=0.8, alpha=0.85)
ax.axhline(rg.mean(), color='#e05252', ls='--', lw=1.2,
           label=f'Mean: {rg.mean():.2f} Å')
ax.set(xlabel='Time (ns)', ylabel='Rg (Å)', title='Radius of Gyration (protein)')
ax.legend(fontsize=9); plt.tight_layout()
plt.savefig('analysis/rg.png', dpi=300, bbox_inches='tight')
print("  ✅ analysis/rg.png")` : ''}

print("\\n✅ All analyses complete → analysis/")`,

    'Full Runner': `#!/bin/bash
# ============================================================
#  FULL PIPELINE RUNNER  |  ${proj.name}
# ============================================================
set -euo pipefail
cd "${proj.dir}"

LOGFILE="logs/pipeline_$(date +%Y%m%d_%H%M%S).log"
mkdir -p logs

step() {
  echo ""
  echo "╔══════════════════════════════════════╗"
  printf "║  STEP %s: %-28s ║\\n" "$1" "$2"
  echo "╚══════════════════════════════════════╝"
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] Step $1: $2" | tee -a "$LOGFILE"
}

trap 'echo "FAILED at line $LINENO" | tee -a "$LOGFILE"; exit 1' ERR

step 1 "Ligand Parametrization"
bash input/ligand_param.sh 2>&1 | tee -a "$LOGFILE"

step 2 "System Preparation (tLEaP)"
bash input/system_prep.sh 2>&1 | tee -a "$LOGFILE"

step 3 "MD Simulation (OpenMM)"
python md_simulation.py 2>&1 | tee -a "$LOGFILE"

step 4 "Trajectory Analysis"
python analysis.py 2>&1 | tee -a "$LOGFILE"

echo ""
echo "══════════════════════════════════════════"
echo "  PIPELINE COMPLETE : $(date +%H:%M:%S)"
echo "  Log : $LOGFILE"
echo "══════════════════════════════════════════"`,
  };

  const STEP_CODE = [CODE.Project, '', CODE['Lig. Param'], CODE['System Prep'], '', '', '', CODE.Simulation, CODE.Analysis, ''];

  /* ── STEP RENDERERS ──────────────────────────────────────────── */
  const renderS0 = () => (
    <div>
      <Card title="Project Configuration" icon="📋">
        <FR label="Project Name">
          <Inp v={proj.name} s={v => setProj(p => ({ ...p, name: v }))} placeholder="MD_Project_001" />
        </FR>
        <FR label="Working Directory">
          <Inp v={proj.dir} s={v => setProj(p => ({ ...p, dir: v }))} placeholder="/home/user/md_sim" />
        </FR>
        <FR label="Description">
          <Inp v={proj.desc} s={v => setProj(p => ({ ...p, desc: v }))} placeholder="Protein–ligand MD study" />
        </FR>
      </Card>
      <Card title="Required Software" icon="📦">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {[
            ['OpenMM', '≥ 8.0', 'Core MD engine', S.teal, true],
            ['Antechamber', 'AMBER', 'Ligand parametrization', S.teal, true],
            ['MDTraj', '≥ 1.9', 'Trajectory analysis', S.teal, true],
            ['OpenBabel', '≥ 3.0', 'Format conversion', S.teal, true],
            ['NumPy / Pandas', 'latest', 'Data processing', S.purple, true],
            ['Matplotlib', '≥ 3.5', 'Plots', S.purple, true],
            ['scikit-learn', '≥ 1.0', 'PCA (optional)', S.sec, false],
            ['OpenFF Toolkit', '≥ 0.15', 'Alt. parametrization', S.sec, false],
          ].map(([n, v, d, c, r]) => (
            <div key={n} style={{
              background: r ? c + '0d' : '#0d1117',
              border: `1px solid ${r ? c + '30' : S.brd}`,
              borderRadius: 6, padding: '7px 10px',
              display: 'flex', alignItems: 'center', gap: 8,
            }}>
              <div style={{ width: 6, height: 6, borderRadius: 3, background: c, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 11, color: S.txt, fontFamily: 'monospace' }}>{n}</div>
                <div style={{ fontSize: 10, color: S.muted }}>{v} · {d}</div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );

  const renderS1 = () => (
    <div>
      <Card title="Structure Files" icon="📂">
        <FR label="Input Format">
          <Sel v={files.fmt} s={v => setFiles(p => ({ ...p, fmt: v }))}
            opts={[['pdb', 'PDB (.pdb)'], ['cif', 'mmCIF (.cif)'], ['mol2', 'MOL2 (.mol2)'], ['prmtop', 'AMBER pre-built (.prmtop)']]} />
        </FR>
        <FR label="Protein Structure" hint="Cleaned and protonated">
          <Inp v={files.prot} s={v => setFiles(p => ({ ...p, prot: v }))} placeholder="protein.pdb" />
        </FR>
        <div style={{ marginBottom: 12, marginTop: 4 }}>
          <Tog v={files.hasLig} s={v => setFiles(p => ({ ...p, hasLig: v }))} label="System contains a small-molecule ligand" />
        </div>
        {files.hasLig && (
          <FR label="Ligand File" hint="mol2 / sdf / pdb / pdbqt">
            <Inp v={files.lig} s={v => setFiles(p => ({ ...p, lig: v }))} placeholder="ligand.mol2" />
          </FR>
        )}
      </Card>
      <Card title="Protein Preparation Checklist" icon="🧹">
        <div style={{ fontSize: 11, color: S.sec, lineHeight: 1.9 }}>
          <div>① Remove water, crystal contacts, and non-essential HETATMs</div>
          <div>② Assign protonation states at pH {lp.pH} using H++ or PROPKA</div>
          <div>③ Repair missing loops/residues with Modeller or Swiss-Model</div>
          <div>④ Add missing hydrogens; verify disulfide bridges</div>
        </div>
        <Mono># Quick protein cleaning with PDB4AMBER{'\n'}pdb4amber -i protein_raw.pdb -o {files.prot} --nohyd --dry</Mono>
      </Card>
    </div>
  );

  const renderS2 = () => (
    <div>
      <Card title="Parametrization Method" icon="⚗️">
        <Grid2>
          <FR label="Force Field">
            <Sel v={lp.ff} s={v => setLp(p => ({ ...p, ff: v }))}
              opts={[['gaff2', 'GAFF2  ★ Recommended'], ['gaff', 'GAFF'], ['openff-2.1.0', 'OpenFF Sage 2.1'], ['openff-2.0.0', 'OpenFF Sage 2.0']]} />
          </FR>
          <FR label="Charge Method" hint="AM1-BCC = standard">
            <Sel v={lp.ch} s={v => setLp(p => ({ ...p, ch: v }))}
              opts={[['bcc', 'AM1-BCC  ★ Standard'], ['resp', 'RESP  (high accuracy)'], ['gas', 'Gasteiger  (fast)'], ['mul', 'Mulliken'], ['cm2', 'CM2']]} />
          </FR>
        </Grid2>
      </Card>
      <Card title="Ligand Properties" icon="🔬">
        <Grid4>
          <FR label="Residue Name" hint="3–4 chars">
            <Inp v={lp.res} s={v => setLp(p => ({ ...p, res: v.toUpperCase().slice(0, 4) }))} placeholder="LIG" />
          </FR>
          <FR label="Net Charge" hint="Integer">
            <Inp type="number" v={lp.nc} s={v => setLp(p => ({ ...p, nc: v }))} min="-5" max="5" step="1" />
          </FR>
          <FR label="Multiplicity">
            <Sel v={lp.mul} s={v => setLp(p => ({ ...p, mul: v }))}
              opts={[['1', '1 (Singlet)'], ['2', '2 (Doublet)'], ['3', '3 (Triplet)']]} />
          </FR>
          <FR label="pH" hint="For protonation">
            <Inp type="number" v={lp.pH} s={v => setLp(p => ({ ...p, pH: v }))} step="0.1" min="0" max="14" />
          </FR>
        </Grid4>
      </Card>
      <Card title="Workflow" icon="🔗">
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', padding: '6px 0' }}>
          {['mol2 / sdf', '→', 'antechamber', '→', 'parmchk2', '→', 'tLEaP', '→', 'prmtop + inpcrd'].map((s, i) =>
            s === '→' ? (
              <span key={i} style={{ color: S.teal, fontSize: 14, fontWeight: 700 }}>→</span>
            ) : (
              <div key={i} style={{
                background: '#0d1117', border: `1px solid ${S.brd2}`, borderRadius: 5,
                padding: '4px 10px', fontSize: 11, color: S.sec, fontFamily: 'monospace',
              }}>{s}</div>
            )
          )}
        </div>
        <Info type="info">parmchk2 automatically identifies missing torsions and Lennard-Jones parameters not in the base GAFF2 parameter set and writes them to ligand.frcmod.</Info>
      </Card>
    </div>
  );

  const renderS3 = () => (
    <div>
      <Card title="Solvation Box" icon="💧">
        <Grid2>
          <FR label="Water Model">
            <Sel v={sp.water} s={v => setSp(p => ({ ...p, water: v }))}
              opts={[['tip3p', 'TIP3P  ★ Standard'], ['tip4pew', 'TIP4P-Ew'], ['spce', 'SPC/E'], ['opc', 'OPC  (high accuracy)'], ['tip3pfb', 'TIP3P-FB']]} />
          </FR>
          <FR label="Box Geometry">
            <Sel v={sp.box} s={v => setSp(p => ({ ...p, box: v }))}
              opts={[['octahedral', 'Truncated Octahedral  ★'], ['cubic', 'Cubic'], ['rectangular', 'Rectangular']]} />
          </FR>
          <FR label="Box Padding (Å)" hint="≥ 10 Å recommended">
            <Inp type="number" v={sp.pad} s={v => setSp(p => ({ ...p, pad: v }))} min="8" max="25" step="0.5" />
          </FR>
          <FR label="Protein Force Field">
            <Sel v={sp.pff} s={v => setSp(p => ({ ...p, pff: v }))}
              opts={[['ff14SB', 'ff14SB  ★'], ['ff19SB', 'ff19SB'], ['ff03.r1', 'ff03.r1'], ['charmm36m', 'CHARMM36m']]} />
          </FR>
        </Grid2>
      </Card>
      <Card title="Ion Composition" icon="🧂">
        <Grid3>
          <FR label="Salt Concentration (M)" hint="0.15 = physiological">
            <Inp type="number" v={sp.salt} s={v => setSp(p => ({ ...p, salt: v }))} step="0.05" min="0" max="2" />
          </FR>
          <FR label="Cation">
            <Sel v={sp.pos} s={v => setSp(p => ({ ...p, pos: v }))}
              opts={[['Na+', 'Na⁺'], ['K+', 'K⁺'], ['Mg2+', 'Mg²⁺'], ['Ca2+', 'Ca²⁺']]} />
          </FR>
          <FR label="Anion">
            <Sel v={sp.neg} s={v => setSp(p => ({ ...p, neg: v }))}
              opts={[['Cl-', 'Cl⁻'], ['Br-', 'Br⁻'], ['F-', 'F⁻']]} />
          </FR>
        </Grid3>
        <Info type="info">System is first neutralized (net charge → 0), then {sp.salt} M {sp.pos}/{sp.neg} is added to match the target ionic strength.</Info>
      </Card>
    </div>
  );

  const renderS4 = () => (
    <div>
      <Card title="Non-bonded Interactions" icon="⚡">
        <FR label="Electrostatics Method">
          <Sel v={ff.nb} s={v => setFF(p => ({ ...p, nb: v }))}
            opts={[['PME', 'PME — Particle Mesh Ewald  ★ (periodic)'], ['NoCutoff', 'NoCutoff  (vacuum / gas phase)'], ['CutoffPeriodic', 'CutoffPeriodic'], ['LJPME', 'LJPME  (PME for LJ too)']]} />
        </FR>
        <Grid2>
          <FR label="Cutoff Distance (nm)" hint="Standard: 1.0–1.2 nm">
            <Inp type="number" v={ff.cut} s={v => setFF(p => ({ ...p, cut: v }))} step="0.1" min="0.8" max="2.0" />
          </FR>
          <FR label="Bond Constraints">
            <Sel v={ff.con} s={v => setFF(p => ({ ...p, con: v }))}
              opts={[['HBonds', 'HBonds → 2 fs  ★'], ['AllBonds', 'AllBonds → 1 fs'], ['HAngles', 'HAngles → 4 fs'], ['None', 'None (short dt required)']]} />
          </FR>
        </Grid2>
        <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginTop: 4 }}>
          <Tog v={ff.rw} s={v => setFF(p => ({ ...p, rw: v }))} label="Rigid Water" />
          <Tog v={ff.dc} s={v => setFF(p => ({ ...p, dc: v }))} label="Long-range Dispersion Correction" />
          <Tog v={ff.hmr} s={v => setFF(p => ({ ...p, hmr: v }))} label="H-Mass Repartitioning (hydrogenMass = 1.5 amu)" />
        </div>
      </Card>
      <Card title="Integrator" icon="⏱️">
        <Grid3>
          <FR label="Timestep (fs)">
            <Sel v={nvt.ts} s={v => setNvt(p => ({ ...p, ts: v }))}
              opts={[['1', '1 fs (no constraints)'], ['2', '2 fs (HBonds)  ★'], ['4', '4 fs (HAngles + HMR)']]} />
          </FR>
          <FR label="Temperature (K)">
            <Inp type="number" v={nvt.temp} s={v => setNvt(p => ({ ...p, temp: v }))} min="100" max="600" step="10" />
          </FR>
          <FR label="Friction (ps⁻¹)">
            <Inp type="number" v={nvt.fric} s={v => setNvt(p => ({ ...p, fric: v }))} min="0.1" max="20" step="0.1" />
          </FR>
        </Grid3>
      </Card>
      <Card title="Compute Platform" icon="🖥️">
        <Grid2>
          <FR label="Platform">
            <Sel v={npt.plat} s={v => setNpt(p => ({ ...p, plat: v }))}
              opts={[['CUDA', 'CUDA  (NVIDIA GPU)  ★'], ['OpenCL', 'OpenCL  (AMD / Intel GPU)'], ['CPU', 'CPU  (multi-threaded)'], ['Reference', 'Reference  (debug, slow)']]} />
          </FR>
          <FR label="Floating-point Precision">
            <Sel v={npt.prec} s={v => setNpt(p => ({ ...p, prec: v }))}
              opts={[['mixed', 'Mixed  ★  (fast + accurate)'], ['single', 'Single  (fastest)'], ['double', 'Double  (most accurate)']]} />
          </FR>
        </Grid2>
      </Card>
    </div>
  );

  const renderS5 = () => (
    <div>
      <Card title="Energy Minimization" icon="🔽" color={mn.on ? S.teal + '20' : S.brd}>
        <div style={{ marginBottom: 14 }}>
          <Tog v={mn.on} s={v => setMn(p => ({ ...p, on: v }))} label="Enable Energy Minimization before dynamics" />
        </div>
        {mn.on ? (
          <>
            <Grid2>
              <FR label="Max Iterations" hint="0 = until convergence">
                <Inp type="number" v={mn.iter} s={v => setMn(p => ({ ...p, iter: v }))} min="0" max="100000" step="500" />
              </FR>
              <FR label="Tolerance (kJ/mol/nm)">
                <Inp type="number" v={mn.tol} s={v => setMn(p => ({ ...p, tol: v }))} min="1" max="1000" step="1" />
              </FR>
            </Grid2>
            <Tog v={mn.save} s={v => setMn(p => ({ ...p, save: v }))} label="Save minimized structure → output/minimized.pdb" />
          </>
        ) : (
          <Info type="warn">Only safe to skip if the system was previously well-equilibrated. New systems should always be minimized.</Info>
        )}
      </Card>
      <Card title="Why Minimize?" icon="💡">
        <div style={{ fontSize: 11, color: S.sec, lineHeight: 1.9 }}>
          <div>① Resolves steric clashes introduced during solvation and ion placement</div>
          <div>② Relaxes unreasonable bond lengths / angles from force field assignment</div>
          <div>③ Prevents kinetic energy blow-up at t = 0</div>
          <div>④ Especially critical after placing the ligand and adding crystal waters</div>
        </div>
      </Card>
    </div>
  );

  const renderS6 = () => (
    <div>
      <Card title="NVT Equilibration" icon="🌡️" color={S.blue + '22'}>
        <Grid2>
          <FR label="Duration">
            <Inp type="number" v={nvt.dur} s={v => setNvt(p => ({ ...p, dur: v }))} min="1" max="10000" />
          </FR>
          <FR label="Unit">
            <Sel v={nvt.unit} s={v => setNvt(p => ({ ...p, unit: v }))}
              opts={[['ps', 'ps (picoseconds)'], ['ns', 'ns (nanoseconds)']]} />
          </FR>
          <FR label="Report Interval (steps)">
            <Inp type="number" v={nvt.li} s={v => setNvt(p => ({ ...p, li: v }))} min="100" max="50000" step="100" />
          </FR>
          <FR label="Log File">
            <Inp v={nvt.lf} s={v => setNvt(p => ({ ...p, lf: v }))} placeholder="equil.log" />
          </FR>
        </Grid2>
        <StatRow items={[['Steps', nvtSteps.toLocaleString()], ['Duration', `${nvt.dur} ${nvt.unit}`], ['Δt', `${nvt.ts} fs`], ['Temp', `${nvt.temp} K`]]} />
      </Card>
      <Card title="NVT Ensemble" icon="💡">
        <div style={{ fontSize: 11, color: S.sec, lineHeight: 1.9 }}>
          <div>• Constant Number · Volume · Temperature</div>
          <div>• Allows the system to thermalize before density equilibration</div>
          <div>• Box dimensions are fixed — avoids pressure artifacts during heat-up</div>
          <div>• Typical: 100–500 ps; use longer for large or complex systems</div>
        </div>
      </Card>
    </div>
  );

  const renderS7 = () => (
    <div>
      <Card title="NPT Production Run" icon="🔄" color={S.purple + '22'}>
        <Grid2>
          <FR label="Duration">
            <Inp type="number" v={npt.dur} s={v => setNpt(p => ({ ...p, dur: v }))} min="1" max="100000" />
          </FR>
          <FR label="Unit">
            <Sel v={npt.unit} s={v => setNpt(p => ({ ...p, unit: v }))}
              opts={[['ns', 'ns (nanoseconds)'], ['ps', 'ps (picoseconds)']]} />
          </FR>
          <FR label="Pressure (bar)">
            <Inp type="number" v={npt.pres} s={v => setNpt(p => ({ ...p, pres: v }))} step="0.1" min="0.1" />
          </FR>
          <FR label="Barostat Frequency (steps)">
            <Inp type="number" v={npt.bf} s={v => setNpt(p => ({ ...p, bf: v }))} min="5" max="200" />
          </FR>
          <FR label="Log Interval (steps)">
            <Inp type="number" v={npt.li} s={v => setNpt(p => ({ ...p, li: v }))} min="100" />
          </FR>
          <FR label="Trajectory Interval (steps)">
            <Inp type="number" v={npt.ti} s={v => setNpt(p => ({ ...p, ti: v }))} min="100" />
          </FR>
          <FR label="Trajectory Format">
            <Sel v={npt.tf} s={v => setNpt(p => ({ ...p, tf: v }))}
              opts={[['dcd', 'DCD  (CHARMM/NAMD)'], ['xtc', 'XTC  (GROMACS)'], ['nc', 'NetCDF  (AMBER)']]} />
          </FR>
          <FR label="Log File">
            <Inp v={npt.lf} s={v => setNpt(p => ({ ...p, lf: v }))} placeholder="production.log" />
          </FR>
        </Grid2>
        <StatRow items={[['Total steps', nptSteps.toLocaleString()], ['Duration', `${nptNs} ns`], ['Traj. frames', nptFrames.toLocaleString()], ['Platform', npt.plat]]} />
      </Card>
      <Card title="Checkpointing" icon="💾">
        <Tog v={npt.ckpt} s={v => setNpt(p => ({ ...p, ckpt: v }))} label="Enable periodic checkpoints (.pdb + .chk)" />
        {npt.ckpt && (
          <FR label="Checkpoint Interval (steps)" hint={`≈ ${(parseInt(npt.ci || 500000) * 2 / 1e6).toFixed(2)} ns`}>
            <Inp type="number" v={npt.ci} s={v => setNpt(p => ({ ...p, ci: v }))} step="100000" min="100000" />
          </FR>
        )}
      </Card>
    </div>
  );

  const renderS8 = () => (
    <div>
      <Card title="Select Analyses" icon="📊">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {[
            ['rmsd', 'RMSD', 'Backbone & ligand deviation over time'],
            ['rmsf', 'RMSF', 'Per-residue flexibility'],
            ['energy', 'Energy / Thermo', 'PE, KE, Temperature, Density'],
            ['den', 'Density Conv.', 'Box density convergence'],
            ['hb', 'H-Bond Analysis', 'Hydrogen bond count & occupancy'],
            ['sasa', 'SASA', 'Solvent accessible surface area'],
            ['pca', 'PCA', 'Conformational space sampling'],
            ['rg', 'Radius of Gyration', 'Protein compactness over time'],
          ].map(([k, l, d]) => (
            <div key={k} onClick={() => setAn(p => ({ ...p, [k]: !p[k] }))} style={{
              cursor: 'pointer', padding: 10, borderRadius: 7, transition: 'all .15s',
              border: `1px solid ${an[k] ? S.teal + '40' : S.brd}`,
              background: an[k] ? S.teal + '0a' : '#0d1117',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{
                  width: 16, height: 16, borderRadius: 4, flexShrink: 0, transition: 'all .15s',
                  border: `2px solid ${an[k] ? S.teal : S.brd2}`,
                  background: an[k] ? S.teal : 'transparent',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  {an[k] && <span style={{ color: S.bg, fontSize: 10, fontWeight: 900 }}>✓</span>}
                </div>
                <span style={{ fontSize: 12, color: S.txt, fontWeight: 600 }}>{l}</span>
              </div>
              <p style={{ fontSize: 10, color: S.muted, marginTop: 3, paddingLeft: 24, marginBottom: 0 }}>{d}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Preview Charts (mock data)" icon="📈">
        {an.rmsd && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, color: S.muted, marginBottom: 5 }}>RMSD (Å) vs Time (ns)</div>
            <ResponsiveContainer width="100%" height={145}>
              <LineChart data={R_D}>
                <CartesianGrid strokeDasharray="3 3" stroke={S.brd} />
                <XAxis dataKey="t" stroke={S.muted} tick={{ fontSize: 9 }} label={{ value: 'ns', position: 'insideRight', offset: 8, fill: S.muted, fontSize: 9 }} />
                <YAxis stroke={S.muted} tick={{ fontSize: 9 }} label={{ value: 'Å', angle: -90, position: 'insideLeft', fill: S.muted, fontSize: 9 }} />
                <Tooltip contentStyle={{ background: S.card, border: `1px solid ${S.brd2}`, fontSize: 10, borderRadius: 6 }} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Line type="monotone" dataKey="pr" stroke={S.teal} dot={false} name="Protein Cα" strokeWidth={1.5} />
                <Line type="monotone" dataKey="li" stroke={S.purple} dot={false} name="Ligand" strokeWidth={1.5} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
        {an.energy && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 10, color: S.muted, marginBottom: 5 }}>Potential Energy (kJ/mol)</div>
            <ResponsiveContainer width="100%" height={120}>
              <AreaChart data={E_D}>
                <CartesianGrid strokeDasharray="3 3" stroke={S.brd} />
                <XAxis dataKey="t" stroke={S.muted} tick={{ fontSize: 9 }} label={{ value: 'ns', position: 'insideRight', offset: 8, fill: S.muted, fontSize: 9 }} />
                <YAxis stroke={S.muted} tick={{ fontSize: 9 }} />
                <Tooltip contentStyle={{ background: S.card, border: `1px solid ${S.brd2}`, fontSize: 10, borderRadius: 6 }} />
                <Area type="monotone" dataKey="pe" stroke="#f97316" fill="#f9731615" dot={false} name="Pot. Energy" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
        {an.rmsf && (
          <div>
            <div style={{ fontSize: 10, color: S.muted, marginBottom: 5 }}>Per-residue RMSF (Å)</div>
            <ResponsiveContainer width="100%" height={120}>
              <AreaChart data={F_D}>
                <CartesianGrid strokeDasharray="3 3" stroke={S.brd} />
                <XAxis dataKey="r" stroke={S.muted} tick={{ fontSize: 9 }} label={{ value: 'Residue', position: 'insideRight', offset: 28, fill: S.muted, fontSize: 9 }} />
                <YAxis stroke={S.muted} tick={{ fontSize: 9 }} label={{ value: 'Å', angle: -90, position: 'insideLeft', fill: S.muted, fontSize: 9 }} />
                <Tooltip contentStyle={{ background: S.card, border: `1px solid ${S.brd2}`, fontSize: 10, borderRadius: 6 }} />
                <Area type="monotone" dataKey="v" stroke={S.blue} fill={S.blue + '15'} dot={false} name="RMSF (Å)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>
    </div>
  );

  const renderS9 = () => (
    <div>
      <Card title="Generated Scripts" icon="💻">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {Object.keys(CODE).map(k => (
            <button key={k} onClick={() => setSTab(k)} style={{
              padding: '5px 12px', borderRadius: 5, fontSize: 11, cursor: 'pointer', transition: 'all .15s',
              background: sTab === k ? S.teal : '#21262d',
              color: sTab === k ? S.bg : S.sec,
              border: sTab === k ? `1px solid ${S.teal}` : `1px solid ${S.brd2}`,
              fontWeight: sTab === k ? 700 : 400,
            }}>{k}</button>
          ))}
        </div>
        <CodeView code={CODE[sTab]} />
      </Card>
      <Card title="Output File Tree" icon="📁">
        <pre style={{
          fontSize: 11, color: S.sec, fontFamily: 'monospace', lineHeight: 1.7, margin: 0,
          background: '#090d14', border: `1px solid ${S.brd}`, borderRadius: 6, padding: 12,
        }}>
{`${proj.dir}/
├── input/
│   ├── ${files.prot}
│   ├── ${files.lig}
│   ├── ligand_${lp.ff}.mol2     ← parametrized mol2
│   └── ligand.frcmod         ← missing parameters
├── solvated.prmtop           ← AMBER topology
├── solvated.inpcrd           ← initial coordinates
├── md_simulation.py
├── analysis.py
├── logs/
│   ├── ${nvt.lf}
│   └── ${npt.lf}
├── output/
│   ├── minimized.pdb
│   ├── equilibrated.pdb
│   ├── trajectory.${npt.tf}
│   └── final.pdb
├── checkpoints/
│   └── ckpt_*.pdb / *.chk
└── analysis/
    ├── rmsd.png
    ├── rmsf.png
    ├── thermodynamics.png
    └── pca.png`}
        </pre>
      </Card>
    </div>
  );

  const RENDERERS = [renderS0, renderS1, renderS2, renderS3, renderS4, renderS5, renderS6, renderS7, renderS8, renderS9];

  /* ── LAYOUT ─────────────────────────────────────────────────── */
  return (
    <div style={{ display: 'flex', height: '100vh', background: S.bg, color: S.pri, fontFamily: "-apple-system,'Segoe UI',sans-serif", overflow: 'hidden', fontSize: 13 }}>

      {/* SIDEBAR */}
      <div style={{ width: 186, background: S.side, borderRight: `1px solid ${S.brd}`, display: 'flex', flexDirection: 'column', flexShrink: 0 }}>
        {/* Logo */}
        <div style={{ padding: '14px 16px', borderBottom: `1px solid ${S.brd}` }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: S.teal, display: 'flex', alignItems: 'center', gap: 7 }}>
            🧬 OpenMM
          </div>
          <div style={{ fontSize: 10, color: S.muted, marginTop: 2 }}>MD Pipeline GUI</div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
          {STEPS.map((s, i) => (
            <button key={i} onClick={() => { setPg(i); setVCode(false); }} style={{
              width: '100%', textAlign: 'left', padding: '8px 14px',
              display: 'flex', alignItems: 'center', gap: 9, fontSize: 11,
              background: pg === i ? S.teal + '12' : 'transparent',
              borderLeft: `2px solid ${pg === i ? S.teal : 'transparent'}`,
              color: pg === i ? S.teal : done.has(i) ? S.sec : S.muted,
              cursor: 'pointer', border: 'none',
              transition: 'all .15s',
            }}>
              <span style={{ fontSize: 14 }}>{s.icon}</span>
              <span style={{ flex: 1, lineHeight: 1.3 }}>{s.label}</span>
              {done.has(i) && <span style={{ color: S.teal + '70', fontSize: 11 }}>✓</span>}
            </button>
          ))}
        </nav>

        {/* Progress */}
        <div style={{ padding: '10px 14px', borderTop: `1px solid ${S.brd}` }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: S.muted, marginBottom: 5 }}>
            <span>Progress</span><span>{done.size}/{STEPS.length}</span>
          </div>
          <div style={{ height: 3, background: S.brd, borderRadius: 2 }}>
            <div style={{
              height: 3, borderRadius: 2,
              background: `linear-gradient(90deg, ${S.teal}, #7c3aed)`,
              width: `${(done.size / STEPS.length) * 100}%`, transition: 'width .4s',
            }} />
          </div>
        </div>
      </div>

      {/* MAIN */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* Header */}
        <div style={{
          background: S.side + 'cc', backdropFilter: 'blur(8px)',
          borderBottom: `1px solid ${S.brd}`, padding: '10px 20px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: S.txt, display: 'flex', alignItems: 'center', gap: 8 }}>
              {STEPS[pg].icon} {STEPS[pg].label}
              {done.has(pg) && <Pill color={S.teal}>Done</Pill>}
            </div>
            <div style={{ fontSize: 10, color: S.muted, marginTop: 1 }}>
              Step {pg + 1} of {STEPS.length}  ·  {proj.name}
              {pg >= 6 && (
                <span style={{ marginLeft: 8, display: 'inline-flex', gap: 4 }}>
                  <Pill color={S.purple}>{npt.dur} {npt.unit}</Pill>
                  <Pill color={S.teal}>{nvt.temp} K</Pill>
                  <Pill color={S.blue}>{npt.plat}</Pill>
                </span>
              )}
            </div>
          </div>
          {STEP_CODE[pg] && (
            <button onClick={() => setVCode(v => !v)} style={{
              padding: '6px 14px', borderRadius: 6, fontSize: 11, cursor: 'pointer', transition: 'all .15s',
              background: vCode ? S.teal + '18' : S.brd,
              color: vCode ? S.teal : S.sec,
              border: `1px solid ${vCode ? S.teal + '40' : S.brd2}`,
            }}>
              {vCode ? '⚙ Config' : '{ } Code'}
            </button>
          )}
        </div>

        {/* Breadcrumb */}
        <div style={{
          background: S.side, borderBottom: `1px solid ${S.brd}`,
          padding: '5px 18px', display: 'flex', alignItems: 'center', gap: 0, overflowX: 'auto',
        }}>
          {STEPS.map((s, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center' }}>
              <div onClick={() => { setPg(i); setVCode(false); }} style={{
                display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer',
                padding: '2px 7px', borderRadius: 4, fontSize: 10, whiteSpace: 'nowrap',
                background: pg === i ? S.teal + '15' : 'transparent',
                color: pg === i ? S.teal : done.has(i) ? '#3fb950' : S.muted,
                transition: 'all .15s',
              }}>
                <span>{s.icon}</span>
                {pg === i && <span>{s.label}</span>}
                {done.has(i) && pg !== i && <span style={{ color: S.teal + '60', fontSize: 8 }}>●</span>}
              </div>
              {i < STEPS.length - 1 && <span style={{ color: S.brd2, fontSize: 11 }}>›</span>}
            </div>
          ))}
        </div>

        {/* Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
          {vCode && STEP_CODE[pg] ? <CodeView code={STEP_CODE[pg]} /> : RENDERERS[pg]()}
        </div>

        {/* Footer */}
        <div style={{
          background: S.side, borderTop: `1px solid ${S.brd}`,
          padding: '10px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        }}>
          <button onClick={goPrev} disabled={pg === 0} style={{
            padding: '7px 18px', borderRadius: 6, fontSize: 12, cursor: pg === 0 ? 'not-allowed' : 'pointer',
            background: 'transparent', color: pg === 0 ? S.brd2 : S.sec,
            border: `1px solid ${pg === 0 ? S.brd : S.brd2}`, opacity: pg === 0 ? 0.4 : 1, transition: 'all .15s',
          }}>
            ← Back
          </button>

          <div style={{ display: 'flex', gap: 5 }}>
            {STEPS.map((_, i) => (
              <div key={i} onClick={() => { setPg(i); setVCode(false); }} style={{
                width: i === pg ? 20 : 7, height: 7, borderRadius: 4, cursor: 'pointer',
                background: i === pg ? S.teal : done.has(i) ? S.teal + '50' : S.brd,
                transition: 'all .25s',
              }} />
            ))}
          </div>

          <button onClick={goNext} disabled={pg === STEPS.length - 1} style={{
            padding: '7px 18px', borderRadius: 6, fontSize: 12, fontWeight: 700,
            cursor: pg === STEPS.length - 1 ? 'not-allowed' : 'pointer',
            background: pg === STEPS.length - 1 ? S.brd : `linear-gradient(135deg, ${S.teal}, #00c49a)`,
            color: pg === STEPS.length - 1 ? S.muted : S.bg,
            border: 'none', opacity: pg === STEPS.length - 1 ? 0.5 : 1, transition: 'all .15s',
          }}>
            {pg === STEPS.length - 1 ? 'Complete ✓' : `Next: ${STEPS[pg + 1].label} →`}
          </button>
        </div>
      </div>
    </div>
  );
}
