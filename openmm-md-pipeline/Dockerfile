# ============================================================
#  Dockerfile — OpenMM MD Pipeline
#  Supports CPU and NVIDIA GPU execution
#
#  Build (CPU):   docker build -t openmm-md .
#  Build (GPU):   docker build --build-arg GPU=1 -t openmm-md-gpu .
#
#  Run (CPU):
#    docker run -v $(pwd):/workspace openmm-md \
#        bash scripts/run_pipeline.sh
#
#  Run (GPU):
#    docker run --gpus all -v $(pwd):/workspace openmm-md-gpu \
#        bash scripts/run_pipeline.sh
# ============================================================

ARG GPU=0

FROM continuumio/miniconda3:latest AS base

LABEL maintainer="OpenMM MD Pipeline"
LABEL description="Protein-ligand MD simulation pipeline"

ENV DEBIAN_FRONTEND=noninteractive
ENV PYTHONUNBUFFERED=1
ENV CONDA_DEFAULT_ENV=openmm-md

# ── System packages ──────────────────────────────────────────
RUN apt-get update && apt-get install -y \
    build-essential \
    wget curl git \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

# ── Create conda environment ─────────────────────────────────
WORKDIR /opt/pipeline
COPY environment.yaml .

RUN conda env create -f environment.yaml \
    && conda clean --all -y

# ── Activate env in shell ─────────────────────────────────────
SHELL ["conda", "run", "-n", "openmm-md", "/bin/bash", "-c"]
RUN echo "conda activate openmm-md" >> ~/.bashrc

# ── Copy pipeline source ──────────────────────────────────────
COPY . /opt/pipeline/
RUN chmod +x /opt/pipeline/scripts/*.sh

# ── Working directory for user data ──────────────────────────
WORKDIR /workspace

# ── Entrypoint ───────────────────────────────────────────────
ENTRYPOINT ["conda", "run", "--no-capture-output", "-n", "openmm-md"]
CMD ["python", "tests/test_setup.py"]
