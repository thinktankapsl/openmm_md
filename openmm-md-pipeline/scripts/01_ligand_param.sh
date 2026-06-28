#!/bin/bash
# ============================================================
#  STEP 1 — LIGAND PARAMETRIZATION
#  Uses: Antechamber (AMBER/AmberTools), parmchk2, OpenBabel
#
#  Usage:
#    bash scripts/01_ligand_param.sh config/config.yaml
# ============================================================
set -euo pipefail

CONFIG="${1:-config/config.yaml}"

# ── Parse config with Python ──────────────────────────────────
eval "$(python3 - << 'PYEOF'
import yaml, sys
cfg = yaml.safe_load(open("'"$CONFIG"'"))
lp  = cfg.get("ligand_parametrization", {})
f   = cfg.get("files", {})
print(f'FF={lp.get("force_field","gaff2")}')
print(f'CH={lp.get("charge_method","bcc")}')
print(f'NC={lp.get("net_charge","0")}')
print(f'MU={lp.get("multiplicity","1")}')
print(f'RN={lp.get("residue_name","LIG")}')
print(f'LIG_FILE={f.get("ligand","input/ligand.mol2")}')
PYEOF
)"

echo "============================================================"
echo "  STEP 1: Ligand Parametrization"
echo "  Force field   : ${FF}"
echo "  Charge method : ${CH}"
echo "  Net charge    : ${NC}    Multiplicity: ${MU}"
echo "  Residue name  : ${RN}"
echo "  Input file    : ${LIG_FILE}"
echo "============================================================"

# ── Detect input format ───────────────────────────────────────
EXT="${LIG_FILE##*.}"
MOL2="ligand.mol2"

if [[ "$EXT" != "mol2" ]]; then
    echo "[1/4] Converting ${LIG_FILE} → ${MOL2}..."
    obabel "${LIG_FILE}" -O "${MOL2}" -h --gen3D 2>/dev/null \
        || obabel "${LIG_FILE}" -O "${MOL2}" -h
else
    echo "[1/4] Input already mol2 — copying..."
    cp "${LIG_FILE}" "${MOL2}"
fi

# ── Antechamber — atom types + partial charges ────────────────
echo "[2/4] Running Antechamber (${CH} charges)..."
antechamber \
    -i  "${MOL2}"          \
    -fi mol2               \
    -o  "ligand_${FF}.mol2" \
    -fo mol2               \
    -c  "${CH}"            \
    -nc "${NC}"            \
    -m  "${MU}"            \
    -at "${FF}"            \
    -rn "${RN}"            \
    -pf y                  \
    -s  2

if [[ ! -f "ligand_${FF}.mol2" ]]; then
    echo "[ERROR] Antechamber failed — check ligand geometry and charge."
    exit 1
fi

# ── parmchk2 — missing force-field parameters ─────────────────
echo "[3/4] Generating FRCMOD (missing parameters)..."
parmchk2 \
    -i "ligand_${FF}.mol2" \
    -f mol2                \
    -o ligand.frcmod       \
    -s "${FF}"

# ── Verify charge sum ─────────────────────────────────────────
echo "[4/4] Verifying partial charge sum..."
python3 - << PYEOF
import re, sys
try:
    txt     = open("ligand_${FF}.mol2").read()
    charges = [float(x) for x in re.findall(r'\S+\s+[\d.-]+\s+[\d.-]+\s+[\d.-]+\s+\S+\s+\d+\s+\S+\s+([\d.-]+)', txt)]
    total   = sum(charges)
    expected = ${NC}
    print(f"  Partial charge sum : {total:.4f}")
    print(f"  Expected           : {expected}")
    if abs(total - expected) > 0.02:
        print(f"  [WARNING] Charge mismatch: delta = {abs(total-expected):.4f}")
    else:
        print(f"  [OK] Charges are consistent")
except Exception as e:
    print(f"  [WARNING] Could not verify charges: {e}")
PYEOF

echo ""
echo "  ✅ Ligand parametrization complete"
echo "     ligand_${FF}.mol2  — GAFF2-typed mol2"
echo "     ligand.frcmod      — missing parameters"
echo ""
