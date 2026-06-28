#!/bin/bash
# ============================================================
#  STEP 2 — SYSTEM PREPARATION (tLEaP)
#  Builds solvated protein-ligand complex with AMBER topology
#
#  Usage:
#    bash scripts/02_system_prep.sh config/config.yaml
# ============================================================
set -euo pipefail

CONFIG="${1:-config/config.yaml}"

# ── Parse config ──────────────────────────────────────────────
eval "$(python3 - << 'PYEOF'
import yaml
cfg = yaml.safe_load(open("'"$CONFIG"'"))
sp  = cfg.get("system_preparation", {})
lp  = cfg.get("ligand_parametrization", {})
f   = cfg.get("files", {})
print(f'PROT_FILE={f.get("protein","input/protein.pdb")}')
print(f'HAS_LIG={str(f.get("has_ligand",True)).upper()}')
print(f'WATER={sp.get("water_model","tip3p")}')
print(f'BOX_TYPE={sp.get("box_type","octahedral")}')
print(f'PAD={sp.get("box_padding",10.0)}')
print(f'SALT={sp.get("salt_concentration",0.15)}')
print(f'POS_ION={sp.get("positive_ion","Na+")}')
print(f'NEG_ION={sp.get("negative_ion","Cl-")}')
print(f'PROT_FF={sp.get("protein_force_field","ff14SB")}')
print(f'LIG_FF={lp.get("force_field","gaff2")}')
print(f'LIG_RES={lp.get("residue_name","LIG")}')
PYEOF
)"

# Strip +/- from ion names for tLEaP
POS_ION_LEAP="${POS_ION//+/}"
POS_ION_LEAP="${POS_ION_LEAP//2/}"
NEG_ION_LEAP="${NEG_ION//-/}"

echo "============================================================"
echo "  STEP 2: System Preparation (tLEaP)"
echo "  Protein FF : ${PROT_FF}   Water: ${WATER}"
echo "  Box        : ${BOX_TYPE}  Padding: ${PAD} Å"
echo "  Salt       : ${SALT} M  ${POS_ION}/${NEG_ION}"
echo "============================================================"

# ── Clean protein with pdb4amber ──────────────────────────────
echo "[1/3] Cleaning protein with pdb4amber..."
if command -v pdb4amber &>/dev/null; then
    pdb4amber -i "${PROT_FILE}" -o protein_clean.pdb --nohyd --dry 2>pdb4amber.log \
        && echo "  → protein_clean.pdb" \
        || { echo "  [WARNING] pdb4amber failed, using original file"; cp "${PROT_FILE}" protein_clean.pdb; }
else
    echo "  [INFO] pdb4amber not found, using ${PROT_FILE} directly"
    cp "${PROT_FILE}" protein_clean.pdb
fi

# ── Select water model leaprc source ─────────────────────────
case "${WATER}" in
    tip3p)   WATER_LEAPRC="leaprc.water.tip3p";   WATER_BOX="TIP3PBOX"  ;;
    tip4pew) WATER_LEAPRC="leaprc.water.tip4pew";  WATER_BOX="TIP4PEWBOX" ;;
    spce)    WATER_LEAPRC="leaprc.water.spce";     WATER_BOX="SPCEBOX"   ;;
    opc)     WATER_LEAPRC="leaprc.water.opc";      WATER_BOX="OPCBOX"    ;;
    tip3pfb) WATER_LEAPRC="leaprc.water.fb3";      WATER_BOX="TIP3PFBOX" ;;
    *)       WATER_LEAPRC="leaprc.water.tip3p";    WATER_BOX="TIP3PBOX"  ;;
esac

# ── Generate tLEaP input ──────────────────────────────────────
echo "[2/3] Generating tLEaP input script..."

if [[ "${HAS_LIG}" == "TRUE" ]]; then
    cat > tleap_prep.in << EOF
# ── Force fields ─────────────────────────────────────────────
source leaprc.protein.${PROT_FF}
source ${WATER_LEAPRC}
source leaprc.${LIG_FF}

# ── Missing ligand parameters ─────────────────────────────────
loadamberparams ligand.frcmod

# ── Load structures ───────────────────────────────────────────
protein = loadpdb protein_clean.pdb
check protein

${LIG_RES} = loadmol2 ligand_${LIG_FF}.mol2
check ${LIG_RES}

# ── Assemble complex ──────────────────────────────────────────
complex = combine {protein ${LIG_RES}}

# ── Solvate ───────────────────────────────────────────────────
$([ "${BOX_TYPE}" = "octahedral" ] && echo "solvateoct complex ${WATER_BOX} ${PAD}" || echo "solvatebox complex ${WATER_BOX} ${PAD}")

# ── Neutralize, then add salt ─────────────────────────────────
addions  complex ${POS_ION_LEAP} 0
addions  complex ${NEG_ION_LEAP} 0
addions2 complex ${POS_ION_LEAP} ${NEG_ION_LEAP} ${SALT}

# ── Summary ───────────────────────────────────────────────────
charge  complex
check   complex

# ── Save ──────────────────────────────────────────────────────
saveamberparm complex solvated.prmtop solvated.inpcrd
savepdb       complex solvated_preview.pdb

quit
EOF
else
    cat > tleap_prep.in << EOF
# ── Force fields (protein only) ───────────────────────────────
source leaprc.protein.${PROT_FF}
source ${WATER_LEAPRC}

# ── Load protein ──────────────────────────────────────────────
protein = loadpdb protein_clean.pdb
check protein

# ── Solvate ───────────────────────────────────────────────────
$([ "${BOX_TYPE}" = "octahedral" ] && echo "solvateoct protein ${WATER_BOX} ${PAD}" || echo "solvatebox protein ${WATER_BOX} ${PAD}")

# ── Neutralize + salt ─────────────────────────────────────────
addions  protein ${POS_ION_LEAP} 0
addions  protein ${NEG_ION_LEAP} 0
addions2 protein ${POS_ION_LEAP} ${NEG_ION_LEAP} ${SALT}

charge  protein
check   protein
saveamberparm protein solvated.prmtop solvated.inpcrd
savepdb       protein solvated_preview.pdb
quit
EOF
fi

# ── Run tLEaP ────────────────────────────────────────────────
echo "[3/3] Running tLEaP..."
tleap -f tleap_prep.in | tee tleap_prep.log

# ── Verify outputs ────────────────────────────────────────────
if [[ ! -f solvated.prmtop ]] || [[ ! -f solvated.inpcrd ]]; then
    echo ""
    echo "[ERROR] tLEaP failed — check tleap_prep.log for details"
    exit 1
fi

# Print system info
python3 - << 'PYEOF'
try:
    import parmed as pmd
    s = pmd.load_file("solvated.prmtop", "solvated.inpcrd")
    print(f"  Atoms    : {len(s.atoms):,}")
    print(f"  Residues : {len(s.residues):,}")
    print(f"  Box      : {s.box[:3]} Å")
except ImportError:
    pass
PYEOF

echo ""
echo "  ✅ System preparation complete"
echo "     solvated.prmtop      — AMBER topology"
echo "     solvated.inpcrd      — initial coordinates + box"
echo "     solvated_preview.pdb — visual check"
echo ""
