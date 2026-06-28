# 🧬 OpenMM MD Pipeline

A complete, production-ready pipeline for protein–ligand Molecular Dynamics simulations using **OpenMM**.  
Covers every stage: ligand parametrization → system preparation → minimization → NVT/NPT equilibration → production run → analysis.

---

## 📁 Project Structure

```
openmm-md-pipeline/
├── config/
│   ├── config.yaml          ← main configuration (edit this)
│   └── config_10ns.yaml     ← example 10 ns run
├── scripts/
│   ├── 01_ligand_param.sh   ← antechamber + parmchk2
│   ├── 02_system_prep.sh    ← tLEaP solvation + ions
│   ├── 03_md_simulation.py  ← OpenMM: minim + NVT + NPT
│   ├── 04_analysis.py       ← MDTraj analysis + plots
│   └── run_pipeline.sh      ← master runner (runs all 4)
├── utils/
│   ├── config_parser.py     ← YAML → Python config loader
│   ├── reporters.py         ← custom OpenMM reporters
│   └── plot_utils.py        ← matplotlib plot helpers
├── tests/
│   ├── test_setup.py        ← verify all dependencies
│   └── test_config.py       ← config parsing unit tests
├── examples/
│   ├── config_1ns.yaml
│   └── config_10ns.yaml
├── notebooks/
│   └── analysis.ipynb       ← interactive analysis notebook
├── environment.yaml         ← conda environment
├── requirements.txt         ← pip dependencies
└── Dockerfile               ← containerized run
```

---

## ⚡ Quick Start

### 1 · Clone & set up environment

```bash
git clone https://github.com/YOUR_USERNAME/openmm-md-pipeline.git
cd openmm-md-pipeline

# Option A – Conda (recommended)
conda env create -f environment.yaml
conda activate openmm-md

# Option B – pip
pip install -r requirements.txt
```

### 2 · Add your input files

```bash
cp /path/to/your/protein.pdb  input/protein.pdb
cp /path/to/your/ligand.mol2  input/ligand.mol2
```

### 3 · Edit config

```bash
nano config/config.yaml   # set project name, duration, platform, etc.
```

### 4 · Run the full pipeline

```bash
bash scripts/run_pipeline.sh config/config.yaml
```

---

## 🔧 Step-by-Step

### Step 1 – Ligand Parametrization

```bash
bash scripts/01_ligand_param.sh config/config.yaml
```

Runs **Antechamber** (GAFF2, AM1-BCC charges) and **parmchk2** to generate:
- `ligand_gaff2.mol2` — parametrized mol2
- `ligand.frcmod`     — missing force-field parameters

### Step 2 – System Preparation

```bash
bash scripts/02_system_prep.sh config/config.yaml
```

Runs **tLEaP** to:
- Build protein–ligand complex
- Solvate in TIP3P water box (truncated octahedral, 10 Å padding)
- Neutralize + add 0.15 M NaCl

Outputs: `solvated.prmtop`, `solvated.inpcrd`

### Step 3 – MD Simulation

```bash
python scripts/03_md_simulation.py --config config/config.yaml
```

Runs the full OpenMM pipeline:
1. Energy minimization
2. NVT equilibration (100 ps)
3. NPT production run (1 ns or as configured)

Outputs saved to `output/`:
- `minimized.pdb`, `equilibrated.pdb`, `final.pdb`
- `trajectory.dcd`
- `logs/equil.log`, `logs/production.log`

### Step 4 – Analysis

```bash
python scripts/04_analysis.py --config config/config.yaml
```

Generates plots in `analysis/`:
- `rmsd.png`           — protein + ligand RMSD
- `rmsf.png`           — per-residue flexibility
- `thermodynamics.png` — PE, temperature, density, volume
- `pca.png`            — conformational sampling (if enabled)

---

## ⚙️ Configuration Reference

Edit `config/config.yaml`:

```yaml
project:
  name: MD_Project_001
  directory: ./output

files:
  protein: input/protein.pdb
  ligand:  input/ligand.mol2
  has_ligand: true

ligand_parametrization:
  force_field:    gaff2       # gaff / gaff2
  charge_method:  bcc         # bcc / resp / gas
  net_charge:     0
  multiplicity:   1
  residue_name:   LIG
  ph:             7.4

system_preparation:
  water_model:         tip3p       # tip3p / tip4pew / spce / opc
  box_type:            octahedral  # octahedral / cubic
  box_padding:         10.0        # Angstroms
  salt_concentration:  0.15        # Molar
  positive_ion:        Na+
  negative_ion:        Cl-
  protein_force_field: ff14SB

md_parameters:
  temperature:   300    # Kelvin
  pressure:      1.0    # bar
  friction:      1.0    # 1/ps
  timestep:      2      # femtoseconds
  nonbonded_cutoff: 1.0 # nm
  constraints:   HBonds
  hmr:           true   # H-mass repartitioning

platform:
  name:      CUDA    # CUDA / OpenCL / CPU
  precision: mixed   # mixed / single / double

minimization:
  enabled:        true
  max_iterations: 5000
  tolerance:      10    # kJ/mol/nm

nvt_equilibration:
  duration:        100
  unit:            ps
  report_interval: 1000

npt_production:
  duration:             1
  unit:                 ns    # ns / ps
  trajectory_format:    dcd   # dcd / xtc
  checkpoints_enabled:  true
  checkpoint_interval:  500000  # steps

analysis:
  rmsd:              true
  rmsf:              true
  energy:            true
  pca:               false
  hbonds:            false
  radius_of_gyration: false
```

---

## 🐳 Docker

```bash
# Build
docker build -t openmm-md .

# Run (CPU)
docker run -v $(pwd):/workspace openmm-md \
    bash scripts/run_pipeline.sh config/config.yaml

# With GPU (NVIDIA)
docker run --gpus all -v $(pwd):/workspace openmm-md \
    bash scripts/run_pipeline.sh config/config.yaml
```

---

## 🧪 Tests

```bash
# Check all dependencies are installed
python tests/test_setup.py

# Run config parser tests
python -m pytest tests/ -v
```

---

## 📦 Dependencies

| Package        | Version  | Purpose                    |
|----------------|----------|----------------------------|
| OpenMM         | ≥ 8.0    | MD engine                  |
| AMBER / AmberTools | 23+  | Antechamber, parmchk2, tLEaP |
| MDTraj         | ≥ 1.9    | Trajectory analysis        |
| OpenBabel      | ≥ 3.0    | Format conversion          |
| NumPy          | ≥ 1.24   | Numerics                   |
| Pandas         | ≥ 2.0    | Data processing            |
| Matplotlib     | ≥ 3.7    | Plotting                   |
| PyYAML         | ≥ 6.0    | Config parsing             |
| scikit-learn   | ≥ 1.3    | PCA                        |
| click          | ≥ 8.1    | CLI                        |

---

## 🔬 Protein Preparation (before running)

1. Remove water, crystal contacts, and non-essential HETATMs
2. Assign protonation states at your target pH (use H++ or PROPKA)
3. Repair missing residues / loops (Modeller, Swiss-Model)
4. Add missing hydrogens

```bash
# Quick clean with PDB4AMBER (part of AmberTools)
pdb4amber -i protein_raw.pdb -o input/protein.pdb --nohyd --dry
```

---

## 📜 License

MIT License — free to use, modify, and distribute.

---

## 🙏 Citation

If you use this pipeline in published work, please cite:

- **OpenMM**: Eastman et al., *PLOS Computational Biology* (2017)
- **AMBER**: Case et al., *AMBER 2023*, University of California, San Francisco
- **MDTraj**: McGibbon et al., *Biophysical Journal* (2015)
- **GAFF2**: Wang et al., *J. Comput. Chem.* (2004)
