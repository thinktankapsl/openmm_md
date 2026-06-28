#!/bin/bash
# ============================================================
#  run_pipeline.sh — MASTER PIPELINE RUNNER
#
#  Runs all 4 pipeline steps in sequence with full logging.
#
#  Usage:
#    bash scripts/run_pipeline.sh [config]  [steps]
#
#  Examples:
#    bash scripts/run_pipeline.sh                         # all steps, default config
#    bash scripts/run_pipeline.sh config/config_10ns.yaml # custom config
#    bash scripts/run_pipeline.sh config/config.yaml 1,2  # only steps 1 and 2
#    bash scripts/run_pipeline.sh config/config.yaml 3,4  # only MD + analysis
# ============================================================
set -euo pipefail

CONFIG="${1:-config/config.yaml}"
STEPS="${2:-1,2,3,4}"   # comma-separated list of steps to run

# ── Colours ──────────────────────────────────────────────────
GRN="\033[0;32m"; YLW="\033[0;33m"; RED="\033[0;31m"
BLD="\033[1m";    RST="\033[0m";     CYN="\033[0;36m"

# ── Derive project directory from config ──────────────────────
PROJ_DIR=$(python3 -c "
import yaml
cfg = yaml.safe_load(open('${CONFIG}'))
print(cfg.get('project', {}).get('directory', './output'))
")
PROJ_NAME=$(python3 -c "
import yaml
cfg = yaml.safe_load(open('${CONFIG}'))
print(cfg.get('project', {}).get('name', 'MD_Project'))
")

# ── Create output dirs ────────────────────────────────────────
mkdir -p "${PROJ_DIR}/logs" input

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
PIPELINE_LOG="${PROJ_DIR}/logs/pipeline_${TIMESTAMP}.log"

# ── Header ────────────────────────────────────────────────────
print_header() {
cat << BANNER
$(printf "${BLD}${CYN}")
  ╔══════════════════════════════════════════════════════╗
  ║          🧬  OpenMM MD Pipeline                     ║
  ╚══════════════════════════════════════════════════════╝
$(printf "${RST}")
  Project  : ${PROJ_NAME}
  Config   : ${CONFIG}
  Steps    : ${STEPS}
  Log      : ${PIPELINE_LOG}
  Started  : $(date '+%Y-%m-%d %H:%M:%S')

BANNER
}

# ── Step header / footer ──────────────────────────────────────
step_header() {
    echo ""
    echo -e "${BLD}${CYN}  ┌──────────────────────────────────────────────────┐${RST}"
    printf  "${BLD}${CYN}  │  STEP %s: %-44s│${RST}\n" "$1" "$2"
    echo -e "${BLD}${CYN}  └──────────────────────────────────────────────────┘${RST}"
    echo    "  [$(date +%H:%M:%S)] Starting Step $1: $2" | tee -a "${PIPELINE_LOG}"
}

step_done() {
    echo -e "  ${GRN}✅  Step $1 complete  ($(date +%H:%M:%S))${RST}"
    echo    "  [$(date +%H:%M:%S)] Step $1 done" | tee -a "${PIPELINE_LOG}"
}

step_skip() {
    echo -e "  ${YLW}⏭  Step $1 skipped${RST}"
}

# ── Error handler ─────────────────────────────────────────────
trap 'echo -e "\n${RED}  ❌  Pipeline failed at line $LINENO  ($(date +%H:%M:%S))${RST}" | tee -a "${PIPELINE_LOG}"; exit 1' ERR

# ── Helper: check if step should run ─────────────────────────
should_run() {
    echo ",$STEPS," | grep -q ",$1,"
}

# ═════════════════════════════════════════════════════════════
print_header | tee -a "${PIPELINE_LOG}"

T_START=$(date +%s)

# ── STEP 1: Ligand Parametrization ───────────────────────────
if should_run 1; then
    step_header 1 "Ligand Parametrization (Antechamber + parmchk2)"
    bash scripts/01_ligand_param.sh "${CONFIG}" 2>&1 | tee -a "${PIPELINE_LOG}"
    step_done 1
else
    step_skip 1
fi

# ── STEP 2: System Preparation ───────────────────────────────
if should_run 2; then
    step_header 2 "System Preparation (tLEaP solvation)"
    bash scripts/02_system_prep.sh "${CONFIG}" 2>&1 | tee -a "${PIPELINE_LOG}"
    step_done 2
else
    step_skip 2
fi

# ── Verify AMBER files exist before MD ───────────────────────
if should_run 3; then
    if [[ ! -f solvated.prmtop ]] || [[ ! -f solvated.inpcrd ]]; then
        echo -e "${RED}  [ERROR] solvated.prmtop / solvated.inpcrd not found.${RST}"
        echo -e "${YLW}  Run Steps 1+2 first, or provide pre-built AMBER files.${RST}"
        exit 1
    fi
fi

# ── STEP 3: MD Simulation ────────────────────────────────────
if should_run 3; then
    step_header 3 "MD Simulation (OpenMM: minim + NVT + NPT)"
    python scripts/03_md_simulation.py --config "${CONFIG}" 2>&1 | tee -a "${PIPELINE_LOG}"
    step_done 3
else
    step_skip 3
fi

# ── STEP 4: Analysis ─────────────────────────────────────────
if should_run 4; then
    step_header 4 "Trajectory Analysis (MDTraj + matplotlib)"
    python scripts/04_analysis.py --config "${CONFIG}" 2>&1 | tee -a "${PIPELINE_LOG}"
    step_done 4
else
    step_skip 4
fi

# ── Final summary ─────────────────────────────────────────────
T_END=$(date +%s)
T_ELAPSED=$(( T_END - T_START ))
HOURS=$(( T_ELAPSED / 3600 ))
MINS=$(( (T_ELAPSED % 3600) / 60 ))
SECS=$(( T_ELAPSED % 60 ))

echo ""
echo -e "${BLD}${GRN}"
cat << 'DONE'
  ╔══════════════════════════════════════════════════════╗
  ║          ✅  Pipeline Complete                      ║
  ╚══════════════════════════════════════════════════════╝
DONE
printf "${RST}"
printf "  Wall time : %02d:%02d:%02d\n" "${HOURS}" "${MINS}" "${SECS}"
printf "  Log file  : %s\n\n" "${PIPELINE_LOG}"
